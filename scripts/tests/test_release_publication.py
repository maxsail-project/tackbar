"""Offline publication and deployment handoff tests."""

from dataclasses import asdict, replace
import io
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from scripts import release_publication as release


VERSION = "v0.7.38"
NAME = "Californian — Una navegación"
PREPARED = "a" * 40
OTHER = "b" * 40
REPOSITORY = "https://github.com/maxsail-project/tackbar"
BODY = f"""## {VERSION} {NAME}

### English

Release notes preserve accents, newlines and apostrophes.

```markdown
## v0.7.15 This is an example inside a fence.
```

### Issues

- [#123]({REPOSITORY}/issues/123) — Completed improvement

### Validation

The exact push run passed.

---

### Español

La descripción bilingüe conserva la puntuación.

### Issues

- [#123]({REPOSITORY}/issues/123) — Completed improvement

### Validación

El CI del commit está en verde.
"""
CHANGELOG = "# Changelog\n\n" + BODY + "\n---\n\n## v0.7.37 Historical release\n\nOld text.\n"
PREPARATION = release.Preparation(1, "READY_FOR_PUBLICATION", VERSION, NAME, PREPARED, release.body_digest(BODY))


def record(preparation=PREPARATION):
    return f"Completed.\n\n{release.PREPARATION_MARKER}\n```json\n{json.dumps(asdict(preparation))}\n```\n"


def ci_run(number=10, attempt=1, **overrides):
    return {
        "id": number + 100,
        "head_sha": PREPARED,
        "head_branch": "main",
        "event": "push",
        "run_number": number,
        "run_attempt": attempt,
        "status": "completed",
        "conclusion": "success",
        **overrides,
    }


def git_ref(sha):
    return {"object": {"type": "commit", "sha": sha}}


class FakeGitHub:
    web_root = REPOSITORY

    def __init__(self):
        self.issues = [{
            "number": 123,
            "title": f"Prepare {VERSION} {NAME}",
            "labels": [{"name": "group:operations"}, {"name": "release-preparation"}],
            "state": "closed",
            "state_reason": "completed",
        }]
        self.comments = [{"body": record()}]
        self.runs = [ci_run()]
        self.main_shas = [PREPARED, PREPARED]
        self.tag = None
        self.release = None
        self.tag_result = None
        self.release_result = None
        self.dispatch_result = (200, {"workflow_run_id": 456})
        self.calls = []

    def pages(self, path, params=None, *, key=None):
        self.calls.append(("GET", path, params, key))
        if path == "/issues":
            return iter(self.issues)
        if path == "/issues/123/comments":
            return iter(self.comments)
        if path == "/releases":
            return iter([self.release] if self.release else [])
        if path == "/actions/workflows/sonarqube.yml/runs":
            return iter(self.runs)
        raise AssertionError(f"Unexpected GET {path}")

    def get(self, path, *, missing_ok=False):
        self.calls.append(("GET", path, missing_ok))
        if path == "/git/ref/heads/main":
            return git_ref(self.main_shas.pop(0))
        if path == f"/git/ref/tags/{VERSION}":
            if self.tag is None and not missing_ok:
                raise release.ApiFailure(404)
            return self.tag
        if path == f"/releases/tags/{VERSION}":
            return self.release
        raise AssertionError(f"Unexpected GET {path}")

    def request(self, method, path, payload):
        self.calls.append((method, path, payload))
        if (method, path) == ("POST", "/git/refs"):
            if self.tag_result:
                raise self.tag_result
            self.tag = git_ref(payload["sha"])
            return 201, self.tag
        if (method, path) == ("POST", "/releases"):
            if self.release_result:
                raise self.release_result
            self.release = dict(payload)
            return 201, self.release
        if (method, path) == ("POST", "/actions/workflows/deploy-production.yml/dispatches"):
            if isinstance(self.dispatch_result, Exception):
                raise self.dispatch_result
            return self.dispatch_result
        raise AssertionError(f"Unexpected request {method} {path}")

    @property
    def writes(self):
        return [call for call in self.calls if call[0] != "GET"]


class PreparationTests(unittest.TestCase):
    def test_exact_body_preserves_internal_separator_and_fenced_heading(self):
        body = release.extract_release_body(CHANGELOG, VERSION, NAME)
        self.assertEqual(body.encode("utf-8"), BODY.encode("utf-8"))
        self.assertTrue(body.endswith("\n"))
        self.assertNotIn("Historical release", body)

    def test_historical_v0_7_37_unchanged_digest(self):
        changelog = Path(__file__).resolve().parents[2] / "CHANGELOG.md"
        body = release.extract_release_body(changelog.read_bytes().decode("utf-8"), "v0.7.37", "Californian — Touch-ready Admin")
        self.assertEqual(
            release.body_digest(body),
            "0cf94af47c8d189ca03baf8797fcd518f229aa22ba52ee20e55c27470d2476b8",
        )

    def test_only_exact_version_matches(self):
        changelog = CHANGELOG.replace("## v0.7.37 Historical", "## v0.7.380 Historical")
        self.assertEqual(release.extract_release_body(changelog, VERSION, NAME), BODY)

    def test_invalid_changelog_cases(self):
        cases = {
            "missing version": CHANGELOG.replace(VERSION, "v0.7.99"),
            "duplicate version": CHANGELOG.replace("## v0.7.37", f"## {VERSION}"),
            "wrong name": CHANGELOG.replace(NAME, "Wrong — Name"),
            "missing historical separator": CHANGELOG.replace("\n---\n\n## v0.7.37", "\n\n## v0.7.37"),
            "missing language separator": CHANGELOG.replace("\n---\n\n### Español", "\n\n### Español"),
            "no Spanish validation": CHANGELOG.replace("### Validación", "### Checks"),
            "empty validation": CHANGELOG.replace("El CI del commit está en verde.", ""),
            "fenced QA headings": CHANGELOG.replace("### Issues", "```md\n### Issues\n```", 1),
        }
        for case, changelog in cases.items():
            with self.subTest(case=case), self.assertRaises(release.Blocked):
                release.extract_release_body(changelog, VERSION, NAME)

    def test_parse_record_in_human_comment(self):
        self.assertEqual(release.parse_preparation(["Other comment.", record()], VERSION), PREPARATION)

    def test_invalid_record_cases(self):
        cases = {
            "no marked record": ["Status: READY_FOR_PUBLICATION"],
            "duplicate record": [record(), record()],
            "duplicate marker": [record() + release.PREPARATION_MARKER],
            "nested marker": ["````text\n" + record() + "````\n"],
            "duplicate keys": [record().replace('"schema_version": 1', '"schema_version": 1, "schema_version": 1')],
            "wrong schema type": [record(replace(PREPARATION, schema_version=True))],
            "unsupported schema": [record(replace(PREPARATION, schema_version=2))],
            "not ready": [record(replace(PREPARATION, status="DRAFT"))],
            "wrong version": [record(replace(PREPARATION, version="v0.7.3"))],
            "wrong hash": [record(replace(PREPARATION, body_sha256="ABC"))],
            "wrong family": [record(replace(PREPARATION, release_name="Other — Subtitle"))],
            "malformed JSON": [record().replace("schema_version", 'schema"version')],
        }
        for case, comments in cases.items():
            with self.subTest(case=case), self.assertRaises(release.Blocked):
                release.parse_preparation(comments, VERSION)


class PublicationTests(unittest.TestCase):
    def setUp(self):
        self.api = FakeGitHub()

    def publish(self, version=VERSION, sha=PREPARED):
        return release.publish(self.api, version, sha, lambda _: CHANGELOG)

    def assert_preflight_blocks(self, reason):
        with self.assertRaisesRegex(release.Blocked, reason):
            self.publish()
        self.assertEqual(self.api.writes, [])

    def test_success_only_creates_exact_immutable_artifacts(self):
        report = self.publish()
        self.assertEqual(
            self.api.writes,
            [
                ("POST", "/git/refs", {"ref": f"refs/tags/{VERSION}", "sha": PREPARED}),
                (
                    "POST", "/releases",
                    {
                        "tag_name": VERSION,
                        "target_commitish": PREPARED,
                        "name": f"{VERSION} {NAME}",
                        "body": BODY,
                        "draft": False,
                        "prerelease": False,
                        "generate_release_notes": False,
                    },
                ),
            ],
        )
        self.assertIn(f"CI: {REPOSITORY}/actions/runs/110/attempts/1", report)
        self.assertIn(f"GitHub Release: {REPOSITORY}/releases/tag/{VERSION}", report)
        first_write = self.api.calls.index(self.api.writes[0])
        self.assertEqual(self.api.calls[first_write - 1][0:2], ("GET", "/git/ref/heads/main"))
        issue_queries = [call for call in self.api.calls if call[0:2] == ("GET", "/issues")]
        self.assertEqual(len(issue_queries), 2)

    def test_invalid_input_never_calls_api(self):
        with self.assertRaises(release.Blocked):
            self.publish("v0.7.38\nother=bad")
        self.assertEqual(self.api.calls, [])

    def test_checkout_sha_mismatch(self):
        with self.assertRaisesRegex(release.Blocked, "checkout SHA"):
            self.publish(sha=OTHER)
        self.assertEqual(self.api.writes, [])

    def test_stale_main_between_preflight_and_tag_creation(self):
        self.api.main_shas[-1] = OTHER
        self.assert_preflight_blocks("Remote main no longer matches")

    def test_preparation_issue_is_closed_as_completed(self):
        self.api.issues[0]["state_reason"] = "not_planned"
        self.assert_preflight_blocks("closed as completed")

    def test_wrong_group_label_blocks(self):
        self.api.issues[0]["labels"].append({"name": "group:other"})
        self.assert_preflight_blocks("Issue labels")

    def test_duplicate_preparation_issues(self):
        self.api.issues += [dict(self.api.issues[0], number=321)]
        self.assert_preflight_blocks("exactly one labeled")

    def test_neighboring_version_preparation_issue_is_ignored(self):
        self.api.issues += [dict(self.api.issues[0], number=321, title=f"Prepare v0.7.380 {NAME}")]
        self.assertIn(f"Version: {VERSION}", self.publish())

    def test_title_conflicts_with_completion_record(self):
        self.api.issues[0]["title"] = f"Prepare {VERSION} Californian — Wrong name"
        self.assert_preflight_blocks("title contradicts")

    def test_preparation_record_changes_during_preflight(self):
        pages = self.api.pages

        def changed_record(path, *args, **kwargs):
            if path == "/issues/123/comments":
                reads = sum(call[0:2] == ("GET", path) for call in self.api.calls)
                if reads:
                    self.api.comments = [{"body": record(replace(PREPARATION, body_sha256="b" * 64))}]
            return pages(path, *args, **kwargs)

        with patch.object(self.api, "pages", side_effect=changed_record):
            self.assert_preflight_blocks("record changed")

    def test_body_digest_conflict(self):
        self.api.comments[0]["body"] = record(replace(PREPARATION, body_sha256="b" * 64))
        self.assert_preflight_blocks("SHA-256 differs")

    def test_missing_exact_push_ci(self):
        self.api.runs = [ci_run(head_sha=OTHER), ci_run(head_branch="feature/297"), ci_run(event="workflow_dispatch")]
        self.assert_preflight_blocks("No push-to-main run")

    def test_latest_attempt_pending_blocks_even_with_previous_ci_success(self):
        self.api.runs += [ci_run(attempt=2, status="queued", conclusion=None)]
        self.assert_preflight_blocks("Latest push-to-main sonarqube.yml has not passed")

    def test_ambiguous_latest_ci_attempt_blocks(self):
        self.api.runs += [ci_run()]
        self.assert_preflight_blocks("Ambiguous latest")

    def test_new_failed_ci_attempt_blocks_final_preflight(self):
        def changed_run(_):
            self.api.runs += [ci_run(attempt=2, conclusion="failure")]
            return CHANGELOG

        with self.assertRaisesRegex(release.Blocked, "Latest push-to-main sonarqube.yml has not passed"):
            release.publish(self.api, VERSION, PREPARED, changed_run)
        self.assertEqual(self.api.writes, [])

    def test_existing_tag_blocks(self):
        self.api.tag = git_ref(OTHER)
        self.assert_preflight_blocks("tag already exists")

    def test_existing_draft_release_blocks_even_without_tag(self):
        self.api.release = {"tag_name": VERSION, "draft": True}
        self.assert_preflight_blocks("Release already exists")

    def test_racing_tag_creation_fails_without_replay(self):
        self.api.tag_result = release.ApiFailure(422)
        with self.assertRaisesRegex(release.PublicationUnverified, "Observed tag: absent"):
            self.publish()
        self.assertEqual([path for _, path, _ in self.api.writes], ["/git/refs"])

    def test_external_draft_appearing_after_tag_creation_blocks_release_write(self):
        pages = self.api.pages

        def racing_draft(path, *args, **kwargs):
            if path == "/releases" and self.api.tag:
                self.api.release = {"tag_name": VERSION, "draft": True}
            return pages(path, *args, **kwargs)

        with patch.object(self.api, "pages", side_effect=racing_draft):
            with self.assertRaisesRegex(release.PublicationUnverified, "Observed Release: present"):
                self.publish()
        self.assertEqual([path for _, path, _ in self.api.writes], ["/git/refs"])

    def test_release_failure_preserves_tag_and_reports_partial_publication(self):
        self.api.release_result = release.ApiFailure()
        with self.assertRaisesRegex(release.PublicationUnverified, "present at prepared SHA. Observed Release: absent"):
            self.publish()
        self.assertEqual(self.api.tag, git_ref(PREPARED))
        self.assertEqual([path for _, path, _ in self.api.writes], ["/git/refs", "/releases"])

    def test_malformed_post_creation_ref_is_reported_as_unverified(self):
        original_get = self.api.get

        def malformed_ref(path, **kwargs):
            if path == f"/git/ref/tags/{VERSION}" and self.api.tag:
                return {"object": None}
            return original_get(path, **kwargs)

        with patch.object(self.api, "get", side_effect=malformed_ref):
            with self.assertRaisesRegex(release.PublicationUnverified, "unexpected target"):
                self.publish()
        self.assertEqual([path for _, path, _ in self.api.writes], ["/git/refs"])

    def test_release_body_mismatch_after_write_never_verifies_publication(self):
        original_get = self.api.get

        def modified_release(path, **kwargs):
            if path == f"/releases/tags/{VERSION}":
                return dict(original_get(path, **kwargs), body="Changed")
            return original_get(path, **kwargs)

        with patch.object(self.api, "get", side_effect=modified_release):
            with self.assertRaisesRegex(release.PublicationUnverified, "exact prepared artifacts"):
                self.publish()
        self.assertEqual([path for _, path, _ in self.api.writes], ["/git/refs", "/releases"])


class DeploymentHandoffTests(unittest.TestCase):
    def test_dispatch_only_exact_verified_version_on_main(self):
        api = FakeGitHub()
        self.assertEqual(release.dispatch_deploy(api, VERSION), ("ACCEPTED", f"{REPOSITORY}/actions/runs/456"))
        self.assertEqual(
            api.writes,
            [
                (
                    "POST", "/actions/workflows/deploy-production.yml/dispatches",
                    {"ref": "main", "inputs": {"release_tag": VERSION}, "return_run_details": True},
                )
            ],
        )

    def test_dispatch_accepted_without_run_id(self):
        api = FakeGitHub()
        api.dispatch_result = (204, None)
        self.assertEqual(release.dispatch_deploy(api, VERSION), ("ACCEPTED", None))

    def test_failed_or_uncertain_dispatch_is_never_retried(self):
        for error, state in ((release.ApiFailure(403), "FAILED"), (release.ApiFailure(500), "UNKNOWN"), (release.ApiFailure(), "UNKNOWN")):
            with self.subTest(error=error):
                api = FakeGitHub()
                api.dispatch_result = error
                self.assertEqual(release.dispatch_deploy(api, VERSION), (state, None))
                self.assertEqual(len(api.writes), 1)

    def test_non_main_push_and_rerun_are_blocked_before_client_creation(self):
        base = {"GITHUB_EVENT_NAME": "workflow_dispatch", "GITHUB_REF": "refs/heads/main", "GITHUB_RUN_ATTEMPT": "1"}
        for command in ("publish", "dispatch-deploy"):
            for extra in (
                {"GITHUB_REF": "refs/heads/feature/297"},
                {"GITHUB_EVENT_NAME": "push"},
                {"GITHUB_RUN_ATTEMPT": "2"},
            ):
                with (
                    self.subTest(command=command, extra=extra),
                    patch.dict(os.environ, base | extra, clear=True),
                    patch.object(release.sys, "argv", ["release_publication.py", command, VERSION]),
                    patch.object(release, "github_from_environment") as client,
                    patch("sys.stdout", new_callable=io.StringIO),
                ):
                    self.assertEqual(release.main(), 1)
                    client.assert_not_called()

    def test_dispatch_failure_report_keeps_published_status_distinct(self):
        api = FakeGitHub()
        api.dispatch_result = release.ApiFailure(503)
        env = {"GITHUB_EVENT_NAME": "workflow_dispatch", "GITHUB_REF": "refs/heads/main", "GITHUB_RUN_ATTEMPT": "1"}
        with (
            tempfile.TemporaryDirectory() as directory,
            patch.dict(os.environ, env, clear=True),
            patch.object(release.sys, "argv", ["release_publication.py", "dispatch-deploy", VERSION]),
            patch.object(release, "github_from_environment", return_value=api),
            patch("sys.stdout", new_callable=io.StringIO),
        ):
            summary = Path(directory) / "summary"
            os.environ["GITHUB_STEP_SUMMARY"] = str(summary)
            self.assertEqual(release.main(), 1)
            report = summary.read_text()
        self.assertIn("Deployment dispatch: UNKNOWN", report)
        self.assertIn(f"Published release: {REPOSITORY}/releases/tag/{VERSION}", report)
        self.assertIn("deployment-only retry", report)
        self.assertEqual(len(api.writes), 1)


if __name__ == "__main__":
    unittest.main()
