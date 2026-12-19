"""Generate the preparation record and run the verified GitHub release handoff."""

import argparse
from dataclasses import asdict, dataclass
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener


MAIN = "refs/heads/main"
PREPARATION_MARKER = "<!-- tackbar-release-preparation -->"
VERSION_PATTERN = r"v(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)"
RELEASE_HEADING = re.compile(rf"## ({VERSION_PATTERN})(?=[ \t]|$)")
ISSUE_TITLE = re.compile(rf"Prepare ({VERSION_PATTERN})(?=[ \t]|$)")
FENCE = re.compile(r" {0,3}(`{3,}|~{3,})(.*)")
SHA = re.compile(r"[0-9a-f]{40}")
DIGEST = re.compile(r"[0-9a-f]{64}")
REQUIRED_MAIN_CI = ("sonarqube.yml",)
DEPLOY_WORKFLOW = "deploy-production.yml"


class Blocked(Exception):
    """The workflow cannot safely proceed."""


class ApiFailure(Blocked):
    def __init__(self, status=None):
        self.status = status
        super().__init__(f"GitHub API returned HTTP {status}." if status else "GitHub API response unavailable.")


class PublicationUnverified(Blocked):
    """An immutable mutation was attempted and its result needs review."""


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


class GitHub:
    """A repository-scoped REST client with no redirects or automatic retries."""

    def __init__(self, repository, token, api_url, server_url):
        if not re.fullmatch(r"[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+", repository):
            raise Blocked("Invalid GitHub repository identity.")
        self.api_root = f"{api_url}/repos/{repository}"
        self.web_root = f"{server_url}/{repository}"
        self.headers = {
            "Accept": "application/vnd.github+json",
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
            "X-GitHub-Api-Version": "2022-11-28",
        }
        self.opener = build_opener(NoRedirect)

    def request(self, method, path, payload=None):
        data = json.dumps(payload).encode("utf-8") if payload is not None else None
        request = Request(self.api_root + path, data=data, method=method, headers=self.headers)
        try:
            with self.opener.open(request, timeout=30) as response:
                raw = response.read()
                return response.status, json.loads(raw) if raw else None
        except HTTPError as exc:
            raise ApiFailure(exc.code) from None
        except (URLError, OSError, UnicodeError, ValueError):
            raise ApiFailure() from None

    def get(self, path, *, missing_ok=False):
        try:
            status, value = self.request("GET", path)
        except ApiFailure as exc:
            if missing_ok and exc.status == 404:
                return None
            raise
        if status != 200 or not isinstance(value, dict):
            raise Blocked("Unexpected GitHub record response.")
        return value

    def pages(self, path, params=None, *, key=None):
        for page in range(1, 101):
            query = urlencode({**(params or {}), "per_page": 100, "page": page})
            status, response = self.request("GET", f"{path}?{query}")
            values = response.get(key) if key and isinstance(response, dict) else response
            if status != 200 or not isinstance(values, list) or not all(isinstance(item, dict) for item in values):
                raise Blocked("Unexpected paginated GitHub response.")
            yield from values
            if len(values) < 100:
                return
        raise Blocked("GitHub pagination limit exceeded.")


@dataclass(frozen=True)
class Preparation:
    schema_version: int
    status: str
    version: str
    release_name: str
    prepared_sha: str
    body_sha256: str

    @property
    def title(self):
        return f"{self.version} {self.release_name}"


def version_ok(version):
    if not isinstance(version, str) or not re.fullmatch(VERSION_PATTERN, version):
        raise Blocked("Expected one explicit version in vMAJOR.MINOR.PATCH form.")
    return version


def name_ok(version, name):
    if (
        not isinstance(name, str)
        or not re.fullmatch(r"\S(?:.*\S)? — \S(?:.*\S)?", name)
        or not all(char.isprintable() for char in name)
        or (version.startswith("v0.7.") and not name.startswith("Californian — "))
    ):
        raise Blocked("Release name must follow the approved family — subtitle convention.")
    return name


def sha_ok(value):
    if not isinstance(value, str) or not SHA.fullmatch(value):
        raise Blocked("Expected a complete lowercase commit SHA.")
    return value


def unique_json_object(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError("duplicate key")
        result[key] = value
    return result


def parse_preparation(comments, version):
    marked = [body for body in comments if PREPARATION_MARKER in body]
    if len(marked) != 1 or marked[0].count(PREPARATION_MARKER) != 1:
        raise Blocked("Expected exactly one marked preparation record in the Issue comments.")
    comment = marked[0].replace("\r\n", "\n")
    offsets = [offset for offset, line in unfenced_lines(comment) if line == PREPARATION_MARKER]
    match = re.match(
        rf"(?m)^{re.escape(PREPARATION_MARKER)}\n```json\n(.*?)\n```$",
        comment[offsets[0]:],
        re.DOTALL,
    ) if offsets else None
    if not match:
        raise Blocked("The marked preparation record must be a fenced JSON object.")
    try:
        record = json.loads(match[1], object_pairs_hook=unique_json_object)
        if not isinstance(record, dict):
            raise TypeError
        preparation = Preparation(**record)
    except (TypeError, ValueError, RecursionError):
        raise Blocked("Invalid schema v1 preparation record (including duplicate keys).") from None
    if type(preparation.schema_version) is not int or preparation.schema_version != 1:
        raise Blocked("Unsupported preparation schema version.")
    if preparation.status != "READY_FOR_PUBLICATION" or preparation.version != version:
        raise Blocked("Preparation status or release version does not match the request.")
    name_ok(version, preparation.release_name)
    sha_ok(preparation.prepared_sha)
    if not isinstance(preparation.body_sha256, str) or not DIGEST.fullmatch(preparation.body_sha256):
        raise Blocked("Invalid preparation body SHA-256.")
    return preparation


def unfenced_lines(text):
    """Yield offsets and lines outside Markdown fences without normalizing content."""
    offset = 0
    fence = None
    for raw in text.splitlines(keepends=True):
        line = raw.removesuffix("\n").removesuffix("\r")
        match = FENCE.fullmatch(line)
        if fence:
            if match and match[1][0] == fence[0] and len(match[1]) >= len(fence) and not match[2].strip():
                fence = None
        elif match:
            fence = match[1]
        else:
            yield offset, line
        offset += len(raw)


def extract_release_body(changelog, version, name):
    headings = [(offset, line) for offset, line in unfenced_lines(changelog) if RELEASE_HEADING.match(line)]
    matches = [
        index for index, (_, line) in enumerate(headings) if RELEASE_HEADING.match(line)[1] == version
    ]
    if len(matches) != 1:
        raise Blocked("Expected one matching changelog version heading.")
    index = matches[0]
    start, heading = headings[index]
    if heading != f"## {version} {name}":
        raise Blocked("Changelog heading does not match the prepared release identity.")
    if index + 1 < len(headings):
        body = changelog[start:headings[index + 1][0]]
        boundary = "\n---\n\n"
        if not body.endswith(boundary):
            raise Blocked("Expected the terminal changelog separator before the historical entry.")
        body = body[:-len(boundary)]
    else:
        body = changelog[start:]

    structure = list(unfenced_lines(body))
    languages = [(offset, line) for offset, line in structure if line in ("### English", "### Español")]
    if (
        [line for _, line in languages] != ["### English", "### Español"]
        or not body[:languages[1][0]].endswith("\n---\n\n")
        or any(line.startswith("## ") for _, line in structure[1:])
    ):
        raise Blocked("Expected English and Spanish blocks with their internal separator.")
    spanish_start = languages[1][0]
    for begin, end, validation in (
        (languages[0][0], spanish_start, "### Validation"),
        (spanish_start, len(body), "### Validación"),
    ):
        sections = [(offset, line) for offset, line in structure if begin <= offset < end and line.startswith("### ")]
        for required in ("### Issues", validation):
            matches = [index for index, (_, line) in enumerate(sections) if line == required]
            if len(matches) != 1:
                raise Blocked("Each changelog language requires one Issues and one validation section.")
            section_index = matches[0]
            section_start = sections[section_index][0] + len(required)
            section_end = sections[section_index + 1][0] if section_index + 1 < len(sections) else end
            contents = body[section_start:section_end].removesuffix("\n---\n\n").strip()
            if not contents:
                raise Blocked("Changelog Issues and validation sections must contain evidence.")
    return body


def body_digest(body):
    return hashlib.sha256(body.encode("utf-8")).hexdigest()


def read_changelog(sha):
    """Load exact tracked UTF-8 bytes from the verified checkout commit."""
    sha_ok(sha)
    try:
        result = subprocess.run(
            ["git", "show", f"{sha}:CHANGELOG.md"], check=True, capture_output=True
        )
        return result.stdout.decode("utf-8")
    except (OSError, UnicodeError, subprocess.CalledProcessError):
        raise Blocked("Cannot read UTF-8 CHANGELOG.md at the prepared commit.") from None


def preparation_issue(api, version):
    labels = "release-preparation,group:operations"
    candidates = []
    for issue in api.pages("/issues", {"state": "all", "labels": labels}):
        title = issue.get("title")
        match = ISSUE_TITLE.match(title) if isinstance(title, str) else None
        if match and match[1] == version and "pull_request" not in issue:
            candidates.append(issue)
    if len(candidates) != 1:
        raise Blocked("Expected exactly one labeled release-preparation Issue for this version.")
    issue = candidates[0]
    labels = issue.get("labels")
    if not isinstance(labels, list) or not all(
        isinstance(label, dict) and isinstance(label.get("name"), str) for label in labels
    ):
        raise Blocked("Unreadable preparation Issue labels.")
    issue_labels = {label["name"] for label in labels}
    if "release-preparation" not in issue_labels or {
        label for label in issue_labels if label.startswith("group:")
    } != {"group:operations"}:
        raise Blocked("Preparation Issue labels do not match the release workflow.")
    if issue.get("state") != "closed" or issue.get("state_reason") != "completed":
        raise Blocked("The preparation Issue must be closed as completed.")
    number = issue.get("number")
    if type(number) is not int or number < 1:
        raise Blocked("Invalid preparation Issue number.")
    comments = api.pages(f"/issues/{number}/comments")
    preparation = parse_preparation(
        (comment["body"] for comment in comments if isinstance(comment.get("body"), str)),
        version,
    )
    if issue["title"] != f"Prepare {preparation.title}":
        raise Blocked("Preparation Issue title contradicts the marked release identity.")
    return number, preparation


def require_ci(api, sha):
    sha_ok(sha)
    run_links = []
    for workflow in REQUIRED_MAIN_CI:
        runs = api.pages(
            f"/actions/workflows/{workflow}/runs",
            {"branch": "main", "event": "push", "head_sha": sha},
            key="workflow_runs",
        )
        matching = [
            run for run in runs
            if (run.get("head_sha"), run.get("head_branch"), run.get("event")) == (sha, "main", "push")
        ]
        if not matching:
            raise Blocked(f"No push-to-main run of {workflow} exists for {sha}.")
        order = ("run_number", "run_attempt")
        if any(type(run.get(field)) is not int or run[field] < 1 for run in matching for field in order):
            raise Blocked(f"Unreadable {workflow} run order for {sha}.")
        def ordering(run):
            return tuple(run[field] for field in order)

        latest = max(matching, key=ordering)
        if sum(ordering(run) == ordering(latest) for run in matching) != 1:
            raise Blocked(f"Ambiguous latest {workflow} run for {sha}.")
        run_id = latest.get("id")
        if type(run_id) is not int or run_id < 1:
            raise Blocked(f"Unreadable {workflow} run identity for {sha}.")
        url = f"{api.web_root}/actions/runs/{run_id}/attempts/{latest['run_attempt']}"
        if latest.get("status") != "completed" or latest.get("conclusion") != "success":
            raise Blocked(f"Latest push-to-main {workflow} has not passed for {sha}: {url}")
        run_links.append(url)
    return run_links


def ref_points_to(ref, sha):
    target = ref.get("object") if isinstance(ref, dict) else None
    return isinstance(target, dict) and target.get("type") == "commit" and target.get("sha") == sha


def require_absent(api, version):
    if api.get(f"/git/ref/tags/{version}", missing_ok=True) is not None:
        raise Blocked("The requested tag already exists.")
    require_release_absent(api, version)


def release_exists(api, version):
    # Get-release-by-tag only covers published Releases. Listing also finds drafts.
    for release in api.pages("/releases"):
        tag = release.get("tag_name")
        if not isinstance(tag, str):
            raise Blocked("Unreadable GitHub Release listing.")
        if tag == version:
            return True
    return False


def require_release_absent(api, version):
    if release_exists(api, version):
        raise Blocked("A GitHub Release already exists for the requested tag.")


def require_main(api, sha):
    if not ref_points_to(api.get("/git/ref/heads/main"), sha):
        raise Blocked("Remote main no longer matches the preparation commit.")


def report_partial(api, version, sha, stage, cause):
    try:
        tag = api.get(f"/git/ref/tags/{version}", missing_ok=True)
        if tag is None:
            tag_state = "absent"
        elif ref_points_to(tag, sha):
            tag_state = "present at prepared SHA"
        else:
            tag_state = "present, unexpected target"
    except Blocked:
        tag_state = "unknown"
    try:
        release_state = "present" if release_exists(api, version) else "absent"
    except Blocked:
        release_state = "unknown"
    raise PublicationUnverified(
        f"{stage}: {cause}\n"
        f"Intended version / commit: {version} / {sha}\n"
        f"Observed tag: {tag_state}. Observed Release: {release_state}.\n"
        "Inspect these artifacts before selecting an authorized operator recovery. "
        "Do not rerun publication or move, delete, or overwrite artifacts."
    )


def publish(api, version, run_sha, load=read_changelog):
    version_ok(version)
    sha_ok(run_sha)
    issue, preparation = preparation_issue(api, version)
    sha = preparation.prepared_sha
    if sha != run_sha:
        raise Blocked("The workflow checkout SHA does not match the preparation commit.")
    require_main(api, sha)
    require_ci(api, sha)
    require_absent(api, version)
    body = extract_release_body(load(sha), version, preparation.release_name)
    if body_digest(body) != preparation.body_sha256:
        raise Blocked("Changelog body SHA-256 differs from the completed preparation record.")

    # Run fresh mutable gates just before the first write. Ref creation itself is
    # create-only, so a racing publisher cannot overwrite a tag.
    if preparation_issue(api, version) != (issue, preparation):
        raise Blocked("Preparation Issue or record changed during preflight.")
    ci = require_ci(api, sha)
    require_absent(api, version)
    require_main(api, sha)
    stage = "Create or verify exact tag"
    try:
        status, _ = api.request("POST", "/git/refs", {"ref": f"refs/tags/{version}", "sha": sha})
        if status != 201 or not ref_points_to(api.get(f"/git/ref/tags/{version}"), sha):
            raise Blocked("The create-only tag operation could not be verified.")
        stage = "Create GitHub Release"
        require_release_absent(api, version)
        status, _ = api.request(
            "POST",
            "/releases",
            {
                "tag_name": version,
                "target_commitish": sha,
                "name": preparation.title,
                "body": body,
                "draft": False,
                "prerelease": False,
                "generate_release_notes": False,
            },
        )
        if status != 201:
            raise Blocked("GitHub did not confirm Release creation.")
        stage = "Verify published artifacts"
        release = api.get(f"/releases/tags/{version}")
        if (
            release.get("tag_name") != version
            or release.get("name") != preparation.title
            or release.get("body") != body
            or release.get("draft") is not False
            or release.get("prerelease") is not False
            or not ref_points_to(api.get(f"/git/ref/tags/{version}"), sha)
        ):
            raise Blocked("Tag or published Release does not match the exact prepared artifacts.")
    except Blocked as exc:
        report_partial(api, version, sha, stage, exc)
    return [
        f"Version: {version}",
        f"Preparation Issue: {api.web_root}/issues/{issue}",
        f"Prepared commit: {api.web_root}/commit/{sha}",
        *[f"CI: {link}" for link in ci],
        f"Tag: {api.web_root}/tree/{version}",
        f"GitHub Release: {api.web_root}/releases/tag/{version}",
    ]


def dispatch_deploy(api, version):
    version_ok(version)
    try:
        status, result = api.request(
            "POST",
            f"/actions/workflows/{DEPLOY_WORKFLOW}/dispatches",
            {"ref": "main", "inputs": {"release_tag": version}, "return_run_details": True},
        )
    except ApiFailure as exc:
        rejected = exc.status is not None and 400 <= exc.status < 500 and exc.status not in (408, 429)
        return ("FAILED" if rejected else "UNKNOWN"), None
    if status in (200, 204):
        run_id = result.get("workflow_run_id") if isinstance(result, dict) else None
        run_url = f"{api.web_root}/actions/runs/{run_id}" if type(run_id) is int and run_id > 0 else None
        return "ACCEPTED", run_url
    return "UNKNOWN", None


def require_manual_main():
    if os.environ.get("GITHUB_EVENT_NAME") != "workflow_dispatch" or os.environ.get("GITHUB_REF") != MAIN:
        raise Blocked("Publication requires a manually dispatched workflow on main.")
    if os.environ.get("GITHUB_RUN_ATTEMPT") != "1":
        raise Blocked("Publication and deployment handoff are disabled on workflow reruns.")


def report(title, lines):
    summary = f"### {title}\n\n" + "\n".join(f"- {line}" for line in lines) + "\n"
    print(summary)
    if "GITHUB_STEP_SUMMARY" in os.environ:
        with Path(os.environ["GITHUB_STEP_SUMMARY"]).open("a", encoding="utf-8") as file:
            file.write(summary)


def github_from_environment():
    # The runner supplies both URLs. Restrict schemes so the token never travels in cleartext.
    api_url = os.environ.get("GITHUB_API_URL", "")
    server_url = os.environ.get("GITHUB_SERVER_URL", "")
    token = os.environ.get("GH_TOKEN", "")
    if not token or any(urlsplit(url).scheme != "https" or not urlsplit(url).hostname for url in (api_url, server_url)):
        raise Blocked("Missing valid GitHub runner configuration.")
    return GitHub(os.environ.get("GITHUB_REPOSITORY", ""), token, api_url, server_url)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    record = commands.add_parser("prepare-record")
    record.add_argument("version")
    record.add_argument("name")
    record.add_argument("sha")
    for command in ("publish", "dispatch-deploy"):
        commands.add_parser(command).add_argument("value")
    args = parser.parse_args()
    try:
        if args.command == "prepare-record":
            version = version_ok(args.version)
            name = name_ok(version, args.name)
            sha = sha_ok(args.sha)
            body = extract_release_body(read_changelog(sha), version, name)
            record = Preparation(1, "READY_FOR_PUBLICATION", version, name, sha, body_digest(body))
            print(f"{PREPARATION_MARKER}\n```json\n{json.dumps(asdict(record), indent=2, ensure_ascii=False)}\n```")
            return 0
        require_manual_main()
        api = github_from_environment()
        if args.command == "publish":
            report("PUBLISHED", publish(api, args.value, os.environ.get("GITHUB_SHA", "")))
            with Path(os.environ["GITHUB_OUTPUT"]).open("a", encoding="utf-8") as file:
                file.write(f"version={args.value}\n")
        else:
            status, run_url = dispatch_deploy(api, args.value)
            lines = [f"Published release: {api.web_root}/releases/tag/{args.value}"]
            if run_url:
                lines.append(f"Deploy Production run: {run_url}")
            elif status == "ACCEPTED":
                lines.append(f"Find the run for {args.value} in Deploy Production history.")
            if status != "ACCEPTED":
                lines.append(
                    "Inspect Deploy Production history for the exact tag before any authorized deployment-only retry. "
                    "Do not repeat publication."
                )
            lines.append("Deployment completion is established by Deploy Production.")
            report(f"Deployment dispatch: {status}", lines)
            return int(status != "ACCEPTED")
        return 0
    except Blocked as exc:
        title = "PUBLICATION UNVERIFIED" if isinstance(exc, PublicationUnverified) else "BLOCKED"
        report(title, str(exc).splitlines())
        return 1


if __name__ == "__main__":
    sys.exit(main())
