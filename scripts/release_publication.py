"""Generate the preparation record and run the verified GitHub release handoff."""

import argparse
from dataclasses import asdict, dataclass
from datetime import datetime
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
from urllib.error import HTTPError, URLError
from urllib.parse import quote, urlencode, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener


MAIN = "refs/heads/main"
PREPARATION_MARKER = "<!-- tackbar-release-preparation -->"
AUTHORIZATION_MARKER = "<!-- tackbar-auto-publish -->"
FAST_TRACK_APPROVAL = "<!-- tackbar-fast-track-approval -->"
FAST_TRACK_CANDIDATE = "<!-- tackbar-fast-track-candidate -->"
AUTO_REPOSITORY = "maxsail-project/tackbar"
TRUSTED_MAINTAINER_ID = 220015775
AUTO_EVENTS = ("issues", "workflow_run")
AUTO_ACTION = "publish-release-and-dispatch-deploy"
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


class AlreadyPublished(Blocked):
    """A matching immutable publication already exists."""


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


class GitHub:
    """A GitHub client with no redirects or automatic retries."""

    def __init__(self, repository, token, api_url, server_url):
        if not re.fullmatch(r"[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+", repository):
            raise Blocked("Invalid GitHub repository identity.")
        self.api_root = f"{api_url}/repos/{repository}"
        self.graphql_url = f"{api_url}/graphql"
        self.web_root = f"{server_url}/{repository}"
        self.headers = {
            "Accept": "application/vnd.github+json",
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
            "X-GitHub-Api-Version": "2022-11-28",
        }
        self.opener = build_opener(NoRedirect)

    def request(self, method, path, payload=None):
        return self._request(method, self.api_root + path, payload)

    def _request(self, method, url, payload):
        data = json.dumps(payload).encode("utf-8") if payload is not None else None
        request = Request(url, data=data, method=method, headers=self.headers)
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

    def require_unedited_issue_comment(self, comment):
        if self.graphql_url != "https://api.github.com/graphql":
            raise Blocked("Automatic publication requires GitHub's trusted GraphQL endpoint.")
        node_id = comment.get("node_id")
        if not isinstance(node_id, str) or not node_id:
            raise Blocked("Missing GitHub Issue comment node identity.")
        status, response = self._request(
            "POST",
            self.graphql_url,
            {
                "query": "query($id: ID!) { node(id: $id) { ... on IssueComment { id body lastEditedAt } } }",
                "variables": {"id": node_id},
            },
        )
        data = response.get("data") if isinstance(response, dict) else None
        node = data.get("node") if isinstance(data, dict) else None
        if status != 200 or not isinstance(node, dict) or response.get("errors"):
            raise Blocked("Unable to verify the Issue comment edit state.")
        if node != {"id": node_id, "body": comment["body"], "lastEditedAt": None}:
            raise Blocked("The Issue comment was edited or changed during evidence verification.")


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


@dataclass(frozen=True)
class FastTrackPreparation(Preparation):
    candidate_comment: int
    ci_run_id: int
    ci_run_attempt: int


@dataclass(frozen=True)
class AutomaticEvent:
    preparation_issue: int | None = None
    ci_attempt: tuple[int, int] | None = None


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


def marked_json(body, marker):
    comment = body.replace("\r\n", "\n")
    offsets = [offset for offset, line in unfenced_lines(comment) if line == marker]
    match = re.match(
        rf"(?m)^{re.escape(marker)}\n```json\n(.*?)\n```$",
        comment[offsets[0]:],
        re.DOTALL,
    ) if body.count(marker) == 1 and len(offsets) == 1 else None
    if not match:
        raise Blocked("The marked record must be a fenced JSON object.")
    try:
        record = json.loads(match[1], object_pairs_hook=unique_json_object)
    except (ValueError, RecursionError):
        raise Blocked("Invalid JSON record (including duplicate keys).") from None
    if not isinstance(record, dict):
        raise Blocked("The marked record must contain a JSON object.")
    return record


def parse_preparation(comments, version):
    marked = [body for body in comments if PREPARATION_MARKER in body]
    if len(marked) != 1 or marked[0].count(PREPARATION_MARKER) != 1:
        raise Blocked("Expected exactly one marked preparation record in the Issue comments.")
    try:
        record = marked_json(marked[0], PREPARATION_MARKER)
        if type(record.get("schema_version")) is not int:
            raise Blocked("Unsupported preparation schema version.")
        if record["schema_version"] == 2 and all(
            positive_int(record.get(key)) for key in ("candidate_comment", "ci_run_id", "ci_run_attempt")
        ):
            preparation = FastTrackPreparation(**record)
        elif record["schema_version"] == 1:
            preparation = Preparation(**record)
        else:
            raise Blocked("Unsupported preparation schema version.")
    except TypeError:
        raise Blocked("Invalid preparation record fields.") from None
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
    object_name = f"{sha_ok(sha)}^{{commit}}:CHANGELOG.md\n".encode("ascii")
    try:
        result = subprocess.run(
            ["git", "--no-replace-objects", "cat-file", "--batch"],
            input=object_name, check=True, capture_output=True,
        )
        header, _, payload = result.stdout.partition(b"\n")
        # A batch response has one object header, the exact blob bytes and a framing LF.
        blob = re.fullmatch(rb"[0-9a-f]{40} blob ([0-9]{1,20})", header)
        if blob and len(payload) == int(blob[1]) + 1 and payload.endswith(b"\n"):
            return payload[:-1].decode("utf-8")
    except (OSError, UnicodeError, subprocess.CalledProcessError):
        raise Blocked("Cannot read UTF-8 CHANGELOG.md at the prepared commit.") from None
    raise Blocked("Git did not return a complete CHANGELOG.md blob at the prepared commit.")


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
    all_comments = list(api.pages(f"/issues/{number}/comments"))
    comments = marked_comments(all_comments, PREPARATION_MARKER)
    preparation = parse_preparation((comment["body"] for comment in comments), version)
    if issue["title"] != f"Prepare {preparation.title}":
        raise Blocked("Preparation Issue title contradicts the marked release identity.")
    if trusted_marked_comments(all_comments, FAST_TRACK_CANDIDATE) and not isinstance(
        preparation, FastTrackPreparation
    ):
        raise Blocked("Fast Track candidate requires its schema v2 completion record.")
    return issue, preparation, comments[0]


def latest_push_ci(runs, sha, workflow):
    matching = [
        run for run in runs
        if (run.get("head_sha"), run.get("head_branch"), run.get("event")) == (sha, "main", "push")
    ]
    if not matching:
        raise Blocked(f"No push-to-main run of {workflow} exists for {sha}.")

    def ordering(run):
        key = (run.get("run_number"), run.get("run_attempt"))
        if not all(positive_int(part) for part in key):
            raise Blocked(f"Unreadable {workflow} run order for {sha}.")
        return key

    latest = max(matching, key=ordering)
    if sum(ordering(run) == ordering(latest) for run in matching) != 1:
        raise Blocked(f"Ambiguous latest {workflow} run for {sha}.")
    if not positive_int(latest.get("id")):
        raise Blocked(f"Unreadable {workflow} run identity for {sha}.")
    return latest


def main_ci_runs(api, workflow, sha):
    return api.pages(
        f"/actions/workflows/{workflow}/runs",
        {"branch": "main", "event": "push", "head_sha": sha},
        key="workflow_runs",
    )


def is_tackbar_sonarqube(run):
    return run.get("path") == ".github/workflows/sonarqube.yml" and all(
        isinstance(run.get(key), dict) and run[key].get("full_name") == AUTO_REPOSITORY
        for key in ("repository", "head_repository")
    )


def require_ci(api, sha, automatic=None):
    sha_ok(sha)
    run_links = []
    for workflow in REQUIRED_MAIN_CI:
        latest = latest_push_ci(main_ci_runs(api, workflow, sha), sha, workflow)
        run_id = latest["id"]
        url = f"{api.web_root}/actions/runs/{run_id}/attempts/{latest['run_attempt']}"
        if latest.get("status") != "completed" or latest.get("conclusion") != "success":
            raise Blocked(f"Latest push-to-main {workflow} has not passed for {sha}: {url}")
        if (
            automatic
            and automatic.ci_attempt
            and workflow == "sonarqube.yml"
            and automatic.ci_attempt != (run_id, latest["run_attempt"])
        ):
            raise Blocked("The triggering SonarQube attempt is no longer the latest exact-SHA push CI.")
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


def positive_int(value):
    return type(value) is int and value > 0


def trusted_maintainer(user):
    return (
        isinstance(user, dict)
        and user.get("id") == TRUSTED_MAINTAINER_ID
        and user.get("type") == "User"
    )


def github_timestamp(value):
    try:
        return datetime.strptime(value, "%Y-%m-%dT%H:%M:%SZ")
    except (TypeError, ValueError):
        raise Blocked("Invalid GitHub evidence timestamp.") from None


def trusted_comment(api, comment):
    if not trusted_maintainer(comment.get("user")) or not positive_int(comment.get("id")):
        raise Blocked("Automatic publication requires a trusted maintainer's comment.")
    if comment.get("updated_at") != comment.get("created_at"):
        raise Blocked("Automatic publication requires an unedited comment.")
    api.require_unedited_issue_comment(comment)
    return github_timestamp(comment.get("created_at")), comment["id"]


def marked_comments(comments, marker):
    return [
        comment for comment in comments
        if isinstance(comment.get("body"), str) and marker in comment["body"]
    ]


def trusted_marked_comments(comments, marker):
    return [comment for comment in marked_comments(comments, marker) if trusted_maintainer(comment.get("user"))]


def format_record(marker, record):
    return f"{marker}\n```json\n{json.dumps(record, indent=2, ensure_ascii=False)}\n```"


def changelog_scope(body, repository_url):
    sections = [(offset, line) for offset, line in unfenced_lines(body) if line.startswith("### ")]
    entry = re.compile(rf"- \[#([1-9][0-9]*)\]\({re.escape(repository_url)}/issues/\1\) — \S.*")
    scopes = []
    for index, (offset, line) in enumerate(sections):
        if line != "### Issues":
            continue
        end = sections[index + 1][0] if index + 1 < len(sections) else len(body)
        contents = body[offset + len(line):end].removesuffix("\n---\n\n").strip()
        rows = [entry.fullmatch(row) for row in contents.splitlines()]
        if not rows or any(row is None for row in rows):
            raise Blocked("Automatic publication requires canonical Issue entries in both changelog languages.")
        numbers = {int(row[1]) for row in rows}
        if len(numbers) != len(rows):
            raise Blocked("Automatic publication changelog scope contains duplicate Issues.")
        scopes.append(numbers)
    if len(scopes) != 2 or scopes[0] != scopes[1]:
        raise Blocked("Automatic publication requires identical Issue scope in both changelog languages.")
    return sorted(scopes[0])


@dataclass(frozen=True)
class FastTrackCandidate:
    schema_version: int
    status: str
    delivery_issue: int
    approval_comment: int
    version: str
    release_name: str
    base_sha: str
    implementation_sha: str
    prepared_sha: str
    body_sha256: str


def parse_candidate(markdown):
    try:
        candidate = FastTrackCandidate(**marked_json(markdown, FAST_TRACK_CANDIDATE))
    except TypeError:
        raise Blocked("Invalid Fast Track candidate fields.") from None
    if (
        type(candidate.schema_version) is not int
        or candidate.schema_version != 1
        or candidate.status != "PROVISIONAL"
        or not positive_int(candidate.delivery_issue)
        or not positive_int(candidate.approval_comment)
    ):
        raise Blocked("Invalid provisional Fast Track candidate.")
    name_ok(version_ok(candidate.version), candidate.release_name)
    commits = {sha_ok(value) for value in (candidate.base_sha, candidate.implementation_sha, candidate.prepared_sha)}
    if len(commits) != 3 or not isinstance(candidate.body_sha256, str) or not DIGEST.fullmatch(candidate.body_sha256):
        raise Blocked("Invalid Fast Track candidate commits or body digest.")
    return candidate


def fast_track_approval(number, version, name, issue_body):
    if not positive_int(number):
        raise Blocked("Invalid Fast Track delivery Issue number.")
    if not isinstance(issue_body, str) or not issue_body.strip():
        raise Blocked("Missing delivery Issue body for Fast Track approval.")
    return {
        "schema_version": 1,
        "status": "APPROVED",
        "impact": "Low",
        "action": AUTO_ACTION,
        "delivery_issue": number,
        "issue_body_sha256": body_digest(issue_body),
        "version": version_ok(version),
        "release_name": name_ok(version, name),
    }


def git_output(*arguments):
    try:
        return subprocess.run(["git", *arguments], check=True, capture_output=True).stdout.decode("utf-8")
    except (OSError, UnicodeError, subprocess.CalledProcessError):
        raise Blocked("Unable to inspect the local Fast Track candidate commits.") from None


def changelog_entries(changelog):
    return [(offset, RELEASE_HEADING.match(line)[1]) for offset, line in unfenced_lines(changelog)
            if RELEASE_HEADING.match(line)]


def check_local_candidate(candidate, *, retry=None):
    prepared = sha_ok(candidate.prepared_sha)
    implementation = sha_ok(candidate.implementation_sha)
    base = sha_ok(candidate.base_sha)
    for commit, parent in ((prepared, implementation), (implementation, base)):
        if git_output("show", "-s", "--format=%P", "--end-of-options", commit, "--").split() != [parent]:
            raise Blocked("Fast Track requires two consecutive single-parent commits on its exact base.")
    changed = git_output(
        "diff", "--name-only", "--no-renames", "-z", "--end-of-options", implementation, prepared, "--"
    ).split("\0")[:-1]
    original = read_changelog(base)
    if original != read_changelog(implementation) or any(path != "CHANGELOG.md" for path in changed):
        raise Blocked("Only the preparation commit may change CHANGELOG.md, and it may change only that file.")
    tracked = read_changelog(prepared)
    original_entries = changelog_entries(original)
    tracked_entries = changelog_entries(tracked)
    if not original_entries or len(tracked_entries) < 2:
        raise Blocked("Cannot establish the previous release boundary.")
    original_start, original_version = original_entries[0]
    tracked_start, tracked_version = tracked_entries[0]
    if retry is not None and (original_version == candidate.version) != retry:
        raise Blocked("Fast Track candidate history does not match its initial or correction state.")
    if original_version == candidate.version:
        if len(original_entries) < 2:
            raise Blocked("Cannot establish the historical boundary below the provisional entry.")
        original_boundary, previous_version = original_entries[1]
    else:
        original_boundary, previous_version = original_start, original_version
    tracked_boundary, tracked_previous = tracked_entries[1]
    family, minor, patch = (int(part) for part in previous_version.removeprefix("v").split("."))
    if (
        tracked_version != candidate.version
        or candidate.version != f"v{family}.{minor}.{patch + 1}"
        or tracked_previous != previous_version
        or original[:original_start] != tracked[:tracked_start]
        or original[original_boundary:] != tracked[tracked_boundary:]
    ):
        raise Blocked("Fast Track must preserve the historical changelog and prepare only the next patch.")
    body = extract_release_body(tracked, candidate.version, candidate.release_name)
    if body_digest(body) != candidate.body_sha256 or changelog_scope(
        body, f"https://github.com/{AUTO_REPOSITORY}"
    ) != [candidate.delivery_issue]:
        raise Blocked("Fast Track changelog must match the candidate digest and its single delivery Issue.")
    return previous_version


def require_published_boundary(api, candidate, previous_version):
    latest = api.get("/releases/latest")
    if (
        latest.get("tag_name") != previous_version
        or latest.get("draft") is not False
        or latest.get("prerelease") is not False
    ):
        raise Blocked("Fast Track candidate does not follow the latest published release.")
    tag_ref = quote(f"refs/tags/{previous_version}", safe="")
    published_sha = sha_ok(api.get(f"/commits/{tag_ref}").get("sha"))
    if git_output("merge-base", "--", sha_ok(candidate.base_sha), published_sha).strip() != published_sha:
        raise Blocked("The latest published release is not in the Fast Track candidate base history.")


def require_fast_track_evidence(api, issue, preparation, completion, body):
    if api.web_root != f"https://github.com/{AUTO_REPOSITORY}":
        raise Blocked("Fast Track requires the trusted GitHub repository.")
    comments = trusted_marked_comments(
        api.pages(f"/issues/{issue['number']}/comments"), FAST_TRACK_CANDIDATE
    )
    if not 1 <= len(comments) <= 2:
        raise Blocked("Expected the initial Fast Track candidate and at most one correction candidate.")
    candidates = sorted(
        ((trusted_comment(api, comment), parse_candidate(comment["body"])) for comment in comments),
        key=lambda evidence: evidence[0],
    )
    if len({event[1] for event, _ in candidates}) != len(candidates):
        raise Blocked("Duplicate Fast Track candidate comment identities.")
    prior = candidates[0][1] if len(candidates) == 2 else None
    candidate_time, candidate = candidates[-1]
    if (
        candidate_time[1] != preparation.candidate_comment
        or any(getattr(candidate, field) != getattr(preparation, field)
               for field in ("version", "release_name", "prepared_sha", "body_sha256"))
        or changelog_scope(body, api.web_root) != [candidate.delivery_issue]
    ):
        raise Blocked("Fast Track preparation must bind the latest exact candidate and its single delivery Issue.")
    if prior:
        if (
            candidate.base_sha != prior.prepared_sha
            or any(getattr(candidate, field) != getattr(prior, field)
                   for field in ("delivery_issue", "approval_comment", "version", "release_name"))
        ):
            raise Blocked("Fast Track correction does not continue the original authorized candidate.")
        failed = latest_push_ci(main_ci_runs(api, "sonarqube.yml", prior.prepared_sha), prior.prepared_sha, "sonarqube.yml")
        if not is_tackbar_sonarqube(failed) or (
            failed.get("status"), failed.get("conclusion")
        ) != ("completed", "failure"):
            raise Blocked("Fast Track correction requires a failed exact-SHA push CI for the prior candidate.")
        if github_timestamp(failed.get("updated_at")) > candidate_time[0]:
            raise Blocked("Fast Track correction must follow the failed prior CI.")
        check_local_candidate(prior, retry=False)
    require_published_boundary(api, candidate, check_local_candidate(candidate, retry=prior is not None))
    delivery = api.get(f"/issues/{candidate.delivery_issue}")
    if (
        delivery.get("number") != candidate.delivery_issue or "pull_request" in delivery
        or delivery.get("state") != "closed" or delivery.get("state_reason") != "completed"
    ):
        raise Blocked("Fast Track delivery Issue is not closed as completed.")
    approvals = trusted_marked_comments(
        api.pages(f"/issues/{candidate.delivery_issue}/comments"), FAST_TRACK_APPROVAL
    )
    if len(approvals) != 1:
        raise Blocked("Fast Track requires one trusted, unrevoked Issue approval.")
    approval = approvals[0]
    approval_time = trusted_comment(api, approval)
    approval_record = marked_json(approval["body"], FAST_TRACK_APPROVAL)
    if (
        approval_time[1] != candidate.approval_comment or approval_time >= candidates[0][0]
        or approval_record != fast_track_approval(
            candidate.delivery_issue, candidate.version, candidate.release_name, delivery.get("body")
        )
        or not all(positive_int(approval_record.get(key)) for key in ("schema_version", "delivery_issue"))
    ):
        raise Blocked("Fast Track Issue approval does not match the candidate and reviewed scope.")

    latest = latest_push_ci(
        main_ci_runs(api, "sonarqube.yml", candidate.prepared_sha), candidate.prepared_sha, "sonarqube.yml"
    )
    if (
        not is_tackbar_sonarqube(latest)
        or (latest["id"], latest["run_attempt"]) != (preparation.ci_run_id, preparation.ci_run_attempt)
        or latest.get("status") != "completed" or latest.get("conclusion") != "success"
    ):
        raise Blocked("Fast Track completion does not bind the latest successful exact-SHA CI attempt.")
    finished = github_timestamp(latest.get("updated_at"))
    delivered = github_timestamp(delivery.get("closed_at"))
    completion_time = trusted_comment(api, completion)
    if (
        candidate_time[0] > github_timestamp(latest.get("created_at"))
        or not finished <= delivered <= completion_time[0]
    ):
        raise Blocked("Fast Track needs a provisional candidate before CI and acceptance only after CI.")
    return candidate, candidate_time, approval_time, completion_time, finished


def require_automatic_evidence(api, issue, preparation, completion, body, automatic):
    preparation_number = issue["number"]
    if automatic.preparation_issue and automatic.preparation_issue != preparation_number:
        raise Blocked("The closed Issue is not the matching release preparation.")
    completed = trusted_comment(api, completion)
    closed_at = github_timestamp(issue.get("closed_at"))
    if completed[0] > closed_at:
        raise Blocked("The preparation record must precede completion of the preparation Issue.")
    scope = changelog_scope(body, api.web_root)
    if preparation_number in scope:
        raise Blocked("The preparation Issue cannot authorize its own publication.")
    expected = {
        "schema_version": 1,
        "action": AUTO_ACTION,
        "status": "APPROVED",
        "version": preparation.version,
        "release_name": preparation.release_name,
        "prepared_sha": preparation.prepared_sha,
        "body_sha256": preparation.body_sha256,
        "preparation_issue": preparation_number,
        "scope_issues": scope,
    }
    approvals = []
    for number in scope:
        delivering = api.get(f"/issues/{number}")
        if (
            "pull_request" in delivering
            or delivering.get("number") != number
            or delivering.get("state") != "closed"
            or delivering.get("state_reason") != "completed"
        ):
            raise Blocked(f"Delivery Issue #{number} must be closed as completed.")
        approvals.extend(
            (number, comment)
            for comment in api.pages(f"/issues/{number}/comments")
            if trusted_maintainer(comment.get("user"))
            and isinstance(comment.get("body"), str)
            and AUTHORIZATION_MARKER in comment["body"]
        )
    if len(approvals) != 1:
        raise Blocked("Expected exactly one trusted Auto Publish record across the delivered Issue scope.")
    number, comment = approvals[0]
    approved = trusted_comment(api, comment)
    record = marked_json(comment["body"], AUTHORIZATION_MARKER)
    if (
        record != {**expected, "delivery_issue": number}
        or any(not positive_int(record.get(key)) for key in ("schema_version", "preparation_issue", "delivery_issue"))
        or not all(positive_int(number) for number in record["scope_issues"])
    ):
        raise Blocked(f"Auto Publish record on delivery Issue #{number} does not match the authorized candidate.")
    if approved >= completed:
        raise Blocked("Automatic authorization must precede the trusted preparation completion record.")
    return closed_at, completed, number, approved


def automatic_event(api, expected_repository, event_name, event, sha):
    repository = event.get("repository")
    if (
        expected_repository != AUTO_REPOSITORY
        or api.web_root != f"https://github.com/{AUTO_REPOSITORY}"
        or not isinstance(repository, dict)
        or repository.get("full_name") != AUTO_REPOSITORY
    ):
        raise Blocked("Automatic publication requires the trusted repository.")
    action = event.get("action")
    if event_name == "issues" and action == "closed":
        issue = event.get("issue")
        if (
            isinstance(issue, dict)
            and "pull_request" not in issue
            and issue.get("state_reason") == "completed"
            and positive_int(issue.get("number"))
        ):
            return AutomaticEvent(preparation_issue=issue["number"])
    if event_name == "workflow_run" and action == "completed":
        run = event.get("workflow_run")
        workflow = event.get("workflow")
        if (
            isinstance(run, dict)
            and isinstance(workflow, dict)
            and workflow.get("path") == ".github/workflows/sonarqube.yml"
        ):
            source = run.get("head_repository")
            if (
                isinstance(source, dict)
                and source.get("full_name") == AUTO_REPOSITORY
                and run.get("event") == "push"
                and run.get("head_branch") == "main"
                and run.get("head_sha") == sha
                and run.get("status") == "completed"
                and run.get("conclusion") == "success"
                and positive_int(run.get("id"))
                and positive_int(run.get("run_attempt"))
            ):
                return AutomaticEvent(ci_attempt=(run["id"], run["run_attempt"]))
    raise Blocked("The event is not a matching completed preparation or successful exact-SHA SonarQube push.")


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


def release_matches(release, preparation, body):
    return (
        isinstance(release, dict)
        and release.get("tag_name") == preparation.version
        and release.get("name") == preparation.title
        and release.get("body") == body
        and release.get("draft") is False
        and release.get("prerelease") is False
    )


def require_automatic_absence(api, preparation, body):
    version = preparation.version
    tag = api.get(f"/git/ref/tags/{version}", missing_ok=True)
    if tag is not None:
        published = api.get(f"/releases/tags/{version}", missing_ok=True)
        if ref_points_to(tag, preparation.prepared_sha) and release_matches(published, preparation, body):
            raise AlreadyPublished("The exact tag and GitHub Release already exist. No deployment handoff attempted.")
        raise Blocked("The existing tag or Release is incomplete or conflicts. Inspect the artifacts before recovery.")
    require_release_absent(api, version)


def guarded_evidence(api, issue, preparation, completion, body, automatic):
    fast_track = None
    if isinstance(preparation, FastTrackPreparation):
        fast_track = require_fast_track_evidence(api, issue, preparation, completion, body)
    if automatic is None and fast_track is None:
        return None
    authorization = require_automatic_evidence(
        api, issue, preparation, completion, body, automatic or AutomaticEvent()
    )
    if fast_track and (
        authorization[2] != fast_track[0].delivery_issue
        or authorization[3] <= fast_track[1]
        or authorization[3][0] < fast_track[4]
    ):
        raise Blocked("Fast Track Auto Publish authorization must follow the exact candidate's successful CI.")
    return authorization, fast_track


def publication_preflight(api, version, run_sha, load, automatic):
    version_ok(version)
    sha_ok(run_sha)
    issue, preparation, completion = preparation_issue(api, version)
    sha = preparation.prepared_sha
    if sha != run_sha:
        raise Blocked("The workflow checkout SHA does not match the preparation commit.")
    require_main(api, sha)
    require_ci(api, sha, automatic)
    if automatic is None:
        require_absent(api, version)
    body = extract_release_body(load(sha), version, preparation.release_name)
    if body_digest(body) != preparation.body_sha256:
        raise Blocked("Changelog body SHA-256 differs from the completed preparation record.")
    if automatic is not None:
        require_automatic_absence(api, preparation, body)
    authorization = guarded_evidence(api, issue, preparation, completion, body, automatic)
    return issue["number"], preparation, body, authorization


def resolve_automatic(api, run_sha, automatic, load=read_changelog):
    changelog = load(sha_ok(run_sha))
    for _, line in unfenced_lines(changelog):
        heading = RELEASE_HEADING.match(line)
        if heading:
            version = heading[1]
            publication_preflight(api, version, run_sha, lambda _: changelog, automatic)
            return version
    raise Blocked("No release entry exists at the event SHA.")


def publish(api, version, run_sha, load=read_changelog, *, automatic=None):
    issue, preparation, body, authorization = publication_preflight(api, version, run_sha, load, automatic)
    sha = preparation.prepared_sha

    def recheck_evidence():
        current_issue, current_preparation, completion = preparation_issue(api, version)
        if (current_issue["number"], current_preparation) != (issue, preparation):
            raise Blocked("Preparation Issue or record changed during preflight.")
        if guarded_evidence(
            api, current_issue, current_preparation, completion, body, automatic
        ) != authorization:
            raise Blocked("Publication authorization changed during preflight.")
        return require_ci(api, sha, automatic)

    # Run fresh mutable gates just before the first write. Ref creation itself is
    # create-only, so a racing publisher cannot overwrite a tag.
    ci = recheck_evidence()
    if automatic is None:
        require_absent(api, version)
    else:
        require_automatic_absence(api, preparation, body)
    require_main(api, sha)
    stage = "Create or verify exact tag"
    try:
        status, _ = api.request("POST", "/git/refs", {"ref": f"refs/tags/{version}", "sha": sha})
        if status != 201 or not ref_points_to(api.get(f"/git/ref/tags/{version}"), sha):
            raise Blocked("The create-only tag operation could not be verified.")
        stage = "Create GitHub Release"
        if authorization is not None:
            ci = recheck_evidence()
            require_main(api, sha)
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
            not release_matches(release, preparation, body)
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


def require_first_main(events):
    if os.environ.get("GITHUB_EVENT_NAME") not in events or os.environ.get("GITHUB_REF") != MAIN:
        raise Blocked("Publication requires an allowed workflow event on main.")
    if os.environ.get("GITHUB_RUN_ATTEMPT") != "1":
        raise Blocked("Publication and deployment handoff are disabled on workflow reruns.")


def automatic_from_environment(api, sha):
    try:
        event = json.loads(Path(os.environ["GITHUB_EVENT_PATH"]).read_text(encoding="utf-8"))
    except (KeyError, OSError, UnicodeError, ValueError, RecursionError):
        raise Blocked("Cannot read the GitHub Actions event payload.") from None
    if not isinstance(event, dict):
        raise Blocked("Invalid GitHub Actions event payload.")
    return automatic_event(api, os.environ.get("GITHUB_REPOSITORY"), os.environ.get("GITHUB_EVENT_NAME"), event, sha)


def write_version_output(version):
    with Path(os.environ["GITHUB_OUTPUT"]).open("a", encoding="utf-8") as file:
        file.write(f"version={version}\n")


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


def read_evidence_stdin():
    if sys.stdin.isatty():
        raise Blocked("Provide Fast Track evidence as UTF-8 data on stdin.")
    try:
        return sys.stdin.buffer.read().decode("utf-8")
    except (OSError, UnicodeError):
        raise Blocked("Cannot read UTF-8 Fast Track evidence from stdin.") from None


def fast_track_records(candidate, candidate_comment, preparation_issue_number, evidence):
    if (
        not positive_int(candidate_comment)
        or not positive_int(preparation_issue_number)
        or candidate.delivery_issue == preparation_issue_number
    ):
        raise Blocked("Invalid Fast Track candidate comment or preparation Issue identity.")
    if not isinstance(evidence, dict) or evidence.get("main_sha") != candidate.prepared_sha:
        raise Blocked("Remote main evidence does not match the reviewed Fast Track candidate.")
    runs = evidence.get("workflow_runs")
    if not isinstance(runs, list) or not all(
        isinstance(run, dict) and is_tackbar_sonarqube(run) for run in runs
    ):
        raise Blocked("Expected raw SonarQube runs from the trusted TackBar repository.")
    ci = latest_push_ci(runs, candidate.prepared_sha, "sonarqube.yml")
    if ci.get("status") != "completed" or ci.get("conclusion") != "success":
        raise Blocked("Latest exact-candidate-SHA SonarQube push CI must pass before finalization.")
    common = {
        "version": candidate.version,
        "release_name": candidate.release_name,
        "prepared_sha": candidate.prepared_sha,
        "body_sha256": candidate.body_sha256,
    }
    authorization = {
        **common,
        "schema_version": 1,
        "status": "APPROVED",
        "action": AUTO_ACTION,
        "preparation_issue": preparation_issue_number,
        "delivery_issue": candidate.delivery_issue,
        "scope_issues": [candidate.delivery_issue],
    }
    preparation = FastTrackPreparation(
        **common,
        schema_version=2,
        status="READY_FOR_PUBLICATION",
        candidate_comment=candidate_comment,
        ci_run_id=ci["id"],
        ci_run_attempt=ci["run_attempt"],
    )
    return {
        "authorization_comment": format_record(AUTHORIZATION_MARKER, authorization),
        "completion_comment": format_record(PREPARATION_MARKER, asdict(preparation)),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    record = commands.add_parser("prepare-record")
    record.add_argument("version")
    record.add_argument("name")
    record.add_argument("sha")
    approve = commands.add_parser("fast-track-approval")
    approve.add_argument("version")
    approve.add_argument("name")
    approve.add_argument("issue", type=int)
    approve.description = "Read the exact UTF-8 delivery Issue body from stdin."
    candidate_parser = commands.add_parser("fast-track-candidate")
    candidate_parser.add_argument("version")
    candidate_parser.add_argument("name")
    candidate_parser.add_argument("issue", type=int)
    candidate_parser.add_argument("approval_comment", type=int)
    candidate_parser.add_argument("base_sha")
    candidate_parser.add_argument("implementation_sha")
    candidate_parser.add_argument("prepared_sha")
    finalize = commands.add_parser("fast-track-records")
    finalize.add_argument("candidate_comment", type=int)
    finalize.add_argument("preparation_issue", type=int)
    finalize.description = "Read a UTF-8 JSON object with candidate_markdown and evidence from stdin."
    commands.add_parser("resolve-auto")
    for command in ("publish", "publish-auto", "dispatch-deploy"):
        commands.add_parser(command).add_argument("value")
    args = parser.parse_args()
    try:
        if args.command == "prepare-record":
            version = version_ok(args.version)
            name = name_ok(version, args.name)
            sha = sha_ok(args.sha)
            body = extract_release_body(read_changelog(sha), version, name)
            record = Preparation(1, "READY_FOR_PUBLICATION", version, name, sha, body_digest(body))
            print(format_record(PREPARATION_MARKER, asdict(record)))
            return 0
        if args.command == "fast-track-approval":
            approval = fast_track_approval(args.issue, args.version, args.name, read_evidence_stdin())
            print(format_record(FAST_TRACK_APPROVAL, approval))
            return 0
        if args.command == "fast-track-candidate":
            body = extract_release_body(read_changelog(args.prepared_sha), version_ok(args.version), args.name)
            candidate = FastTrackCandidate(
                1, "PROVISIONAL", args.issue, args.approval_comment, args.version, args.name,
                args.base_sha, args.implementation_sha, args.prepared_sha, body_digest(body),
            )
            markdown = format_record(FAST_TRACK_CANDIDATE, asdict(candidate))
            check_local_candidate(parse_candidate(markdown))
            print(markdown)
            return 0
        if args.command == "fast-track-records":
            try:
                payload = json.loads(read_evidence_stdin(), object_pairs_hook=unique_json_object)
            except (ValueError, RecursionError):
                raise Blocked("Invalid Fast Track acceptance evidence JSON.") from None
            if (
                not isinstance(payload, dict) or set(payload) != {"candidate_markdown", "evidence"}
                or not isinstance(payload["candidate_markdown"], str)
            ):
                raise Blocked("Expected candidate_markdown and evidence in the Fast Track stdin JSON object.")
            candidate = parse_candidate(payload["candidate_markdown"])
            check_local_candidate(candidate)
            print(json.dumps(fast_track_records(
                candidate, args.candidate_comment, args.preparation_issue, payload["evidence"]
            ), indent=2, ensure_ascii=False))
            return 0
        if args.command in ("resolve-auto", "publish-auto"):
            require_first_main(AUTO_EVENTS)
        elif args.command == "dispatch-deploy":
            require_first_main(("workflow_dispatch", *AUTO_EVENTS))
        else:
            require_first_main(("workflow_dispatch",))
        api = github_from_environment()
        sha = os.environ.get("GITHUB_SHA", "")
        if args.command == "resolve-auto":
            try:
                automatic = automatic_from_environment(api, sha)
                version = resolve_automatic(api, sha, automatic)
            except ApiFailure:
                raise
            except Blocked as exc:
                report("AUTO PUBLISH — NO ACTION", str(exc).splitlines())
            else:
                write_version_output(version)
        elif args.command in ("publish", "publish-auto"):
            automatic = automatic_from_environment(api, sha) if args.command == "publish-auto" else None
            report("PUBLISHED", publish(api, args.value, sha, automatic=automatic))
            write_version_output(args.value)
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
    except AlreadyPublished as exc:
        report("ALREADY PUBLISHED", str(exc).splitlines())
        return 0
    except Blocked as exc:
        title = "PUBLICATION UNVERIFIED" if isinstance(exc, PublicationUnverified) else "BLOCKED"
        report(title, str(exc).splitlines())
        return 1


if __name__ == "__main__":
    sys.exit(main())
