"""Offline publication and deployment handoff tests."""

from dataclasses import asdict, replace
import io
import json
import os
from pathlib import Path
import subprocess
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


TRUSTED_USER = {"id": release.TRUSTED_MAINTAINER_ID, "login": "maxsail-project", "type": "User"}
TIME = "2026-12-20T14:00:00Z"
PREPARATION_ISSUE = 123
DELIVERY_ISSUE = 456
DELIVERY_CHANGELOG = CHANGELOG.replace("/issues/123)", "/issues/456)").replace("[#123]", "[#456]")
DELIVERY_BODY = BODY.replace("/issues/123)", "/issues/456)").replace("[#123]", "[#456]")
AUTO_PREPARATION = replace(PREPARATION, body_sha256=release.body_digest(DELIVERY_BODY))


def trusted_comment(body, comment_id, **overrides):
    return {
        "body": body,
        "id": comment_id,
        "node_id": f"IC_{comment_id}",
        "user": TRUSTED_USER,
        "created_at": TIME,
        "updated_at": TIME,
        **overrides,
    }


def authorization(**overrides):
    fields = {
        "schema_version": 1,
        "action": "publish-release-and-dispatch-deploy",
        "status": "APPROVED",
        "version": VERSION,
        "release_name": NAME,
        "prepared_sha": PREPARED,
        "body_sha256": AUTO_PREPARATION.body_sha256,
        "preparation_issue": PREPARATION_ISSUE,
        "delivery_issue": DELIVERY_ISSUE,
        "scope_issues": [DELIVERY_ISSUE],
        **overrides,
    }
    return f"{release.AUTHORIZATION_MARKER}\n```json\n{json.dumps(fields)}\n```\n"


def automatic_payload(event_name, **overrides):
    repository = {"full_name": "maxsail-project/tackbar"}
    if event_name == "issues":
        return {
            "action": "closed",
            "repository": repository,
            "issue": {"number": PREPARATION_ISSUE, "state_reason": "completed", **overrides},
        }
    return {
        "action": "completed",
        "repository": repository,
        "workflow": {"path": ".github/workflows/sonarqube.yml"},
        "workflow_run": ci_run(**{"head_repository": repository, **overrides}),
    }


class AutomaticGitHub(FakeGitHub):
    def __init__(self):
        super().__init__()
        self.issues[0]["closed_at"] = TIME
        self.comments = [trusted_comment(record(AUTO_PREPARATION), 102)]
        self.delivering = {
            DELIVERY_ISSUE: {"number": DELIVERY_ISSUE, "state": "closed", "state_reason": "completed"},
        }
        self.approvals = {DELIVERY_ISSUE: [trusted_comment(authorization(), 101)]}
        self.main_shas = [PREPARED] * 8
        self.edited_comment_ids = set()

    def require_unedited_issue_comment(self, comment):
        if comment["id"] in self.edited_comment_ids:
            raise release.Blocked("The Issue comment was edited.")

    def pages(self, path, params=None, *, key=None):
        for number, comments in self.approvals.items():
            if path == f"/issues/{number}/comments":
                self.calls.append(("GET", path, params, key))
                return iter(comments)
        return super().pages(path, params, key=key)

    def get(self, path, *, missing_ok=False):
        for number, issue in self.delivering.items():
            if path == f"/issues/{number}":
                self.calls.append(("GET", path, missing_ok))
                return issue
        return super().get(path, missing_ok=missing_ok)


class AutomaticPublicationTests(unittest.TestCase):
    def setUp(self):
        self.api = AutomaticGitHub()

    def event(self, event_name="issues", **overrides):
        return release.automatic_event(
            self.api, "maxsail-project/tackbar", event_name, automatic_payload(event_name, **overrides), PREPARED
        )

    def resolve(self, event="issues"):
        return release.resolve_automatic(self.api, PREPARED, self.event(event), lambda _: DELIVERY_CHANGELOG)

    def publish(self, event="issues", changelog=DELIVERY_CHANGELOG):
        return release.publish(self.api, VERSION, PREPARED, lambda _: changelog, automatic=self.event(event))

    def assert_auto_blocks(self, reason):
        with self.assertRaisesRegex(release.Blocked, reason):
            self.publish()
        self.assertEqual(self.api.writes, [])

    def test_completed_preparation_after_ci_wakes_the_publisher(self):
        self.api.issues[0]["state"] = "open"
        with self.assertRaisesRegex(release.Blocked, "closed as completed"):
            self.resolve("workflow_run")
        self.api.issues[0]["state"] = "closed"
        self.assertEqual(self.resolve("issues"), VERSION)
        self.assertEqual(self.api.writes, [])
        self.assertIn(f"Version: {VERSION}", self.publish("issues"))
        self.assertEqual(self.api.release["body"], DELIVERY_BODY)

    def test_successful_ci_after_completed_preparation_wakes_the_publisher(self):
        self.api.runs = []
        with self.assertRaisesRegex(release.Blocked, "No push-to-main run"):
            self.resolve("issues")
        self.api.runs = [ci_run()]
        self.assertEqual(self.resolve("workflow_run"), VERSION)
        self.assertEqual(self.api.writes, [])
        self.assertIn(f"Version: {VERSION}", self.publish("workflow_run"))
        self.assertEqual(self.api.tag, git_ref(PREPARED))

    def test_wrong_event_branch_sha_repository_or_workflow_cannot_wake(self):
        cases = [
            ("workflow_run", {"head_branch": "feature/301"}),
            ("workflow_run", {"head_sha": OTHER}),
            ("workflow_run", {"event": "pull_request"}),
            ("workflow_run", {"conclusion": "failure"}),
            ("workflow_run", {"head_repository": {"full_name": "fork/tackbar"}}),
            ("issues", {"state_reason": "not_planned"}),
            ("issues", {"pull_request": {}}),
        ]
        for event, overrides in cases:
            with self.subTest(event=event, overrides=overrides), self.assertRaises(release.Blocked):
                self.event(event, **overrides)
        payload = automatic_payload("workflow_run")
        payload["workflow"]["path"] = ".github/workflows/similar.yml"
        with self.assertRaises(release.Blocked):
            release.automatic_event(self.api, "maxsail-project/tackbar", "workflow_run", payload, PREPARED)
        with self.assertRaisesRegex(release.Blocked, "trusted repository"):
            release.automatic_event(self.api, "fork/tackbar", "issues", automatic_payload("issues"), PREPARED)
        with self.assertRaisesRegex(release.Blocked, "not the matching release preparation"):
            release.resolve_automatic(self.api, PREPARED, self.event(number=999), lambda _: DELIVERY_CHANGELOG)
        self.assertEqual(self.api.writes, [])

    def test_older_ci_completion_cannot_replace_the_latest_attempt(self):
        self.api.runs.append(ci_run(attempt=2))
        with self.assertRaisesRegex(release.Blocked, "no longer the latest"):
            self.publish("workflow_run")
        self.assertEqual(self.api.writes, [])

    def test_revoked_duplicate_amended_missing_and_untrusted_approval(self):
        cases = [
            ([], "Expected exactly one"),
            ([trusted_comment(authorization(), 101, user={**TRUSTED_USER, "id": 9})], "Expected exactly one"),
            ([trusted_comment(authorization(), 101, user={**TRUSTED_USER, "type": "Bot"})], "Expected exactly one"),
            ([trusted_comment(authorization(), 101, updated_at="2026-12-20T14:01:00Z")], "unedited"),
            ([trusted_comment(authorization(status="REVOKED"), 101)], "does not match"),
            ([trusted_comment(authorization(), 101), trusted_comment(authorization(), 100)], "Expected exactly one"),
            ([trusted_comment(authorization() + release.AUTHORIZATION_MARKER, 101)], "fenced JSON"),
            ([trusted_comment(authorization().replace('"schema_version": 1', '"schema_version": 1, "schema_version": 1'), 101)], "duplicate keys"),
        ]
        for comments, expected in cases:
            with self.subTest(expected=expected):
                self.api = AutomaticGitHub()
                self.api.approvals[DELIVERY_ISSUE] = comments
                self.assert_auto_blocks(expected)

    def test_wrong_bound_candidate_is_rejected(self):
        for wrong in (
            {"action": "prepare"},
            {"version": "v0.7.39"},
            {"release_name": "Californian — Other subtitle"},
            {"prepared_sha": OTHER},
            {"body_sha256": "b" * 64},
            {"preparation_issue": 999},
            {"delivery_issue": 999},
            {"scope_issues": [DELIVERY_ISSUE, 999]},
            {"schema_version": True},
        ):
            with self.subTest(wrong=wrong):
                self.api = AutomaticGitHub()
                self.api.approvals[DELIVERY_ISSUE] = [trusted_comment(authorization(**wrong), 101)]
                self.assert_auto_blocks("does not match the authorized candidate")

    def test_edit_within_same_rest_timestamp_second_is_rejected(self):
        self.api.edited_comment_ids = {101}
        self.assert_auto_blocks("Issue comment was edited")

    def test_historical_completion_cannot_be_authorized_retroactively(self):
        self.api.comments = [trusted_comment(record(AUTO_PREPARATION), 100)]
        self.assert_auto_blocks("must precede")

    def test_untrusted_completion_and_unaccepted_delivering_issue_block(self):
        self.api.comments = [trusted_comment(record(AUTO_PREPARATION), 102, user={"id": 9, "type": "User"})]
        self.assert_auto_blocks("trusted maintainer")
        self.api = AutomaticGitHub()
        self.api.delivering[DELIVERY_ISSUE]["state_reason"] = "not_planned"
        self.assert_auto_blocks("must be closed as completed")

    def test_unrelated_changelog_scope_cannot_be_included(self):
        changed = DELIVERY_BODY.replace(
            " — Completed improvement", f" — Completed improvement\n- [#789]({REPOSITORY}/issues/789) — Other"
        )
        self.api.comments = [trusted_comment(record(replace(AUTO_PREPARATION, body_sha256=release.body_digest(changed))), 102)]
        self.api.delivering[789] = {"number": 789, "state": "closed", "state_reason": "completed"}
        self.api.approvals[789] = []
        self.api.approvals[DELIVERY_ISSUE] = [trusted_comment(authorization(body_sha256=release.body_digest(changed)), 101)]
        with self.assertRaisesRegex(release.Blocked, "does not match the authorized candidate"):
            self.publish(changelog=DELIVERY_CHANGELOG.replace(DELIVERY_BODY, changed))
        self.assertEqual(self.api.writes, [])
        scoped = authorization(body_sha256=release.body_digest(changed), scope_issues=[DELIVERY_ISSUE, 789])
        self.api.approvals[DELIVERY_ISSUE] = [trusted_comment(scoped, 101)]
        self.assertIn(f"Version: {VERSION}", self.publish(changelog=DELIVERY_CHANGELOG.replace(DELIVERY_BODY, changed)))

    def test_exact_body_digest_is_required_before_any_mutation(self):
        with self.assertRaisesRegex(release.Blocked, "SHA-256 differs"):
            self.publish(changelog=DELIVERY_CHANGELOG.replace("preserve accents", "preserve all accents"))
        self.assertEqual(self.api.writes, [])

    def test_preflight_revocation_blocks_tag_creation(self):
        original = self.api.pages

        def revoke_on_recheck(path, *args, **kwargs):
            if path == f"/issues/{DELIVERY_ISSUE}/comments" and any(call[1] == path for call in self.api.calls):
                self.api.approvals[DELIVERY_ISSUE] = []
            return original(path, *args, **kwargs)

        with patch.object(self.api, "pages", side_effect=revoke_on_recheck):
            self.assert_auto_blocks("Expected exactly one")

    def test_revocation_after_tag_creation_preserves_the_partial_state(self):
        original = self.api.request

        def revoke_after_tag(method, path, payload):
            result = original(method, path, payload)
            if path == "/git/refs":
                self.api.approvals[DELIVERY_ISSUE] = []
            return result

        with patch.object(self.api, "request", side_effect=revoke_after_tag):
            with self.assertRaisesRegex(release.PublicationUnverified, "Observed Release: absent"):
                self.publish()
        self.assertEqual([path for _, path, _ in self.api.writes], ["/git/refs"])
        self.api.approvals[DELIVERY_ISSUE] = [trusted_comment(authorization(), 101)]
        with self.assertRaisesRegex(release.Blocked, "incomplete or conflicts"):
            self.publish()
        self.assertEqual(len(self.api.writes), 1)

    def test_duplicate_wake_reads_exact_publication_without_output_or_writes(self):
        self.publish()
        count = len(self.api.writes)
        env = {
            "GITHUB_EVENT_NAME": "workflow_run",
            "GITHUB_REPOSITORY": "maxsail-project/tackbar",
            "GITHUB_REF": "refs/heads/main",
            "GITHUB_SHA": PREPARED,
            "GITHUB_RUN_ATTEMPT": "1",
        }
        real_publish = release.publish
        with tempfile.TemporaryDirectory() as directory:
            event_path = Path(directory) / "event.json"
            event_path.write_text(json.dumps(automatic_payload("workflow_run")), encoding="utf-8")
            output_path = Path(directory) / "output"
            env.update(GITHUB_EVENT_PATH=str(event_path), GITHUB_OUTPUT=str(output_path))
            with (
                patch.dict(os.environ, env, clear=True),
                patch.object(release.sys, "argv", ["release_publication.py", "publish-auto", VERSION]),
                patch.object(release, "github_from_environment", return_value=self.api),
                patch.object(release, "publish", side_effect=lambda *args, **kwargs: real_publish(
                    *args, load=lambda _: DELIVERY_CHANGELOG, **kwargs
                )),
                patch("sys.stdout", new_callable=io.StringIO) as stdout,
            ):
                self.assertEqual(release.main(), 0)
                self.assertIn("ALREADY PUBLISHED", stdout.getvalue())
            self.assertFalse(output_path.exists())
        self.assertEqual(len(self.api.writes), count)

    def test_manual_publication_uses_v1_without_an_automatic_approval(self):
        self.api.approvals[DELIVERY_ISSUE] = []
        result = release.publish(self.api, VERSION, PREPARED, lambda _: DELIVERY_CHANGELOG)
        self.assertIn(f"Version: {VERSION}", result)
        self.assertEqual(len(self.api.writes), 2)


class GitHubCommentEvidenceTests(unittest.TestCase):
    def test_graphql_checks_exact_comment_and_explicit_null_editor_timestamp(self):
        api = release.GitHub("maxsail-project/tackbar", "fixture", "https://api.github.com", "https://github.com")
        comment = trusted_comment(authorization(), 101)
        node = {"id": comment["node_id"], "body": comment["body"], "lastEditedAt": None}
        with patch.object(api, "_request", return_value=(200, {"data": {"node": node}})) as request:
            api.require_unedited_issue_comment(comment)
        method, url, payload = request.call_args.args
        self.assertEqual((method, url), ("POST", "https://api.github.com/graphql"))
        self.assertTrue(payload["query"].startswith("query("))
        self.assertEqual(payload["variables"], {"id": comment["node_id"]})
        bad_responses = [
            {"data": {"node": {**node, "lastEditedAt": TIME}}},
            {"data": {"node": {**node, "body": "Changed."}}},
            {"data": {"node": {"id": node["id"], "body": node["body"]}}},
            {"data": {"node": node}, "errors": [{"message": "Unavailable"}]},
            {"data": {"node": None}},
        ]
        for response in bad_responses:
            with (
                self.subTest(response=response),
                patch.object(api, "_request", return_value=(200, response)),
                self.assertRaises(release.Blocked),
            ):
                api.require_unedited_issue_comment(comment)


TRACK_BASE = "c" * 40
TRACK_IMPLEMENTATION = "d" * 40
PUBLISHED_SHA = "e" * 40
PRIOR_VERSION = "v0.7.37"
ISSUE_BODY = "Reviewed Low-impact Issue and its approved acceptance criteria."
TRACK_CANDIDATE = release.FastTrackCandidate(
    1, "PROVISIONAL", DELIVERY_ISSUE, 11, VERSION, NAME,
    TRACK_BASE, TRACK_IMPLEMENTATION, PREPARED, AUTO_PREPARATION.body_sha256,
)


def fast_track_comment(marker, data, comment_id, timestamp=TIME):
    return trusted_comment(
        release.format_record(marker, data), comment_id, created_at=timestamp, updated_at=timestamp
    )


def track_run(**overrides):
    repository = {"full_name": release.AUTO_REPOSITORY}
    return ci_run(**{
        "path": ".github/workflows/sonarqube.yml",
        "repository": repository,
        "head_repository": repository,
        "created_at": "2026-12-20T14:00:02Z",
        "updated_at": "2026-12-20T14:15:00Z",
        **overrides,
    })


class FastTrackGitHub(AutomaticGitHub):
    def __init__(self):
        super().__init__()
        self.runs = [track_run()]
        self.issues[0]["closed_at"] = "2026-12-20T14:16:00Z"
        self.delivering[DELIVERY_ISSUE].update(body=ISSUE_BODY, closed_at="2026-12-20T14:15:01Z")
        self.approvals[DELIVERY_ISSUE] = [
            fast_track_comment(
                release.FAST_TRACK_APPROVAL,
                release.fast_track_approval(DELIVERY_ISSUE, VERSION, NAME, ISSUE_BODY),
                11,
            ),
            trusted_comment(
                authorization(), 13, created_at="2026-12-20T14:15:01Z", updated_at="2026-12-20T14:15:01Z"
            ),
        ]
        self.preparation = release.FastTrackPreparation(
            **{**asdict(AUTO_PREPARATION), "schema_version": 2},
            candidate_comment=12, ci_run_id=110, ci_run_attempt=1,
        )
        self.comments = [
            fast_track_comment(release.FAST_TRACK_CANDIDATE, asdict(TRACK_CANDIDATE), 12, "2026-12-20T14:00:01Z"),
            fast_track_comment(release.PREPARATION_MARKER, asdict(self.preparation), 14, "2026-12-20T14:15:02Z"),
        ]
        self.published = {"tag_name": PRIOR_VERSION, "draft": False, "prerelease": False}

    def get(self, path, *, missing_ok=False):
        if path == "/releases/latest":
            return self.published
        if path == "/commits/refs%2Ftags%2Fv0.7.37":
            return {"sha": PUBLISHED_SHA}
        return super().get(path, missing_ok=missing_ok)


class FastTrackTests(unittest.TestCase):
    def setUp(self):
        self.api = FastTrackGitHub()

    def publish(self, event=None):
        with (
            patch.object(release, "check_local_candidate", return_value=PRIOR_VERSION) as candidate_check,
            patch.object(release, "git_output", return_value=PUBLISHED_SHA + "\n"),
        ):
            result = release.publish(self.api, VERSION, PREPARED, lambda _: DELIVERY_CHANGELOG, automatic=event)
        candidate_check.assert_any_call(TRACK_CANDIDATE, retry=False)
        return result

    def assert_blocked(self, reason, event=None):
        with self.assertRaisesRegex(release.Blocked, reason):
            self.publish(event)
        self.assertEqual(self.api.writes, [])

    def test_auto_and_manual_publish_same_exact_fast_track_candidate(self):
        for event in (release.AutomaticEvent(preparation_issue=PREPARATION_ISSUE), None):
            with self.subTest(event=event):
                self.api = FastTrackGitHub()
                self.assertIn(f"Version: {VERSION}", self.publish(event))
                self.assertEqual(self.api.release["body"], DELIVERY_BODY)
                self.assertEqual(self.api.tag, git_ref(PREPARED))
                self.assertEqual(len(self.api.writes), 2)

    def test_duplicate_auto_event_observes_completed_artifacts(self):
        event = release.AutomaticEvent(preparation_issue=PREPARATION_ISSUE)
        self.publish(event)
        with self.assertRaises(release.AlreadyPublished):
            self.publish(event)
        self.assertEqual(len(self.api.writes), 2)

    def test_manual_cannot_substitute_v1_or_omit_candidate(self):
        self.api.comments[1]["body"] = record(AUTO_PREPARATION)
        self.assert_blocked("requires its schema v2")
        self.api = FastTrackGitHub()
        self.api.comments.pop(0)
        self.assert_blocked("initial Fast Track candidate")

    def test_revoked_scope_changed_and_edited_approval_are_blocked(self):
        self.api.approvals[DELIVERY_ISSUE].append(
            fast_track_comment(release.FAST_TRACK_APPROVAL, {"status": "REVOKED"}, 15)
        )
        self.assert_blocked("unrevoked Issue approval")
        self.api = FastTrackGitHub()
        self.api.delivering[DELIVERY_ISSUE]["body"] += " Scope drift."
        self.assert_blocked("approved candidate|reviewed scope")
        self.api = FastTrackGitHub()
        self.api.edited_comment_ids.add(11)
        self.assert_blocked("comment was edited")

    def test_fast_track_publication_authorization_cannot_be_omitted(self):
        self.api.approvals[DELIVERY_ISSUE].pop()
        self.assert_blocked("exactly one trusted Auto Publish record")

    def test_revocation_between_preflight_and_tag_blocks_mutation(self):
        require_evidence = release.require_fast_track_evidence
        read_count = 0

        def verify(*args):
            nonlocal read_count
            read_count += 1
            if read_count == 2:
                self.api.approvals[DELIVERY_ISSUE].append(
                    fast_track_comment(release.FAST_TRACK_APPROVAL, {"status": "REVOKED"}, 15)
                )
            return require_evidence(*args)

        with patch.object(release, "require_fast_track_evidence", side_effect=verify):
            self.assert_blocked("unrevoked Issue approval")
        self.assertEqual(read_count, 2)

    def test_wrong_and_newer_ci_attempts_never_finalize(self):
        self.api.runs.append(track_run(attempt=2))
        self.assert_blocked("latest successful exact-SHA CI attempt")
        for overrides in ({"head_branch": "feature/301"}, {"event": "pull_request"}, {"head_sha": OTHER}):
            with self.subTest(overrides=overrides):
                self.api = FastTrackGitHub()
                self.api.runs = [track_run(**overrides)]
                self.assert_blocked("No push-to-main run")

    def test_open_delivery_and_early_acceptance_are_blocked(self):
        self.api.delivering[DELIVERY_ISSUE]["state"] = "open"
        self.assert_blocked("not closed as completed")
        self.api = FastTrackGitHub()
        self.api.delivering[DELIVERY_ISSUE]["closed_at"] = "2026-12-20T14:14:59Z"
        self.assert_blocked("acceptance only after CI")

    def test_conflicting_candidate_comment_and_latest_release_drift_block(self):
        self.api.comments.insert(1, fast_track_comment(
            release.FAST_TRACK_CANDIDATE, asdict(TRACK_CANDIDATE), 22, "2026-12-20T14:00:01Z"
        ))
        self.assert_blocked("bind the latest exact candidate")
        self.api = FastTrackGitHub()
        self.api.published["tag_name"] = "v0.7.36"
        self.assert_blocked("latest published release")

    def test_published_release_must_be_in_base_history(self):
        with (
            patch.object(release, "check_local_candidate", return_value=PRIOR_VERSION),
            patch.object(release, "git_output", return_value=OTHER + "\n"),
            self.assertRaisesRegex(release.Blocked, "not in the Fast Track candidate base history"),
        ):
            release.publish(self.api, VERSION, PREPARED, lambda _: DELIVERY_CHANGELOG)
        self.assertEqual(self.api.writes, [])

    def test_correction_is_allowed_only_from_the_failed_previous_candidate(self):
        previous = replace(
            TRACK_CANDIDATE, base_sha=PUBLISHED_SHA, implementation_sha=OTHER, prepared_sha=TRACK_BASE
        )
        self.api.comments.insert(0, fast_track_comment(release.FAST_TRACK_CANDIDATE, asdict(previous), 115, TIME))
        self.api.approvals[DELIVERY_ISSUE][0].update(
            created_at="2026-12-20T13:59:00Z", updated_at="2026-12-20T13:59:00Z",
        )
        self.api.runs.append(track_run(
            number=9, head_sha=TRACK_BASE, conclusion="failure", updated_at="2026-12-20T14:00:00Z"
        ))
        with (
            patch.object(release, "check_local_candidate", return_value=PRIOR_VERSION) as candidate_check,
            patch.object(release, "git_output", return_value=PUBLISHED_SHA + "\n"),
        ):
            self.assertIn(f"Version: {VERSION}", release.publish(
                self.api, VERSION, PREPARED, lambda _: DELIVERY_CHANGELOG
            ))
        candidate_check.assert_any_call(previous, retry=False)
        candidate_check.assert_any_call(TRACK_CANDIDATE, retry=True)

    def test_correction_without_failed_ci_never_publishes(self):
        previous = replace(
            TRACK_CANDIDATE, base_sha=PUBLISHED_SHA, implementation_sha=OTHER, prepared_sha=TRACK_BASE
        )
        self.api.comments.insert(0, fast_track_comment(release.FAST_TRACK_CANDIDATE, asdict(previous), 115, TIME))
        self.api.runs.append(track_run(number=9, head_sha=TRACK_BASE, conclusion="success"))
        self.assert_blocked("requires a failed exact-SHA push CI")

    def test_final_records_bind_candidate_issue_and_run_from_connector_evidence(self):
        result = release.fast_track_records(TRACK_CANDIDATE, 12, PREPARATION_ISSUE, {
            "main_sha": PREPARED, "workflow_runs": [track_run()],
        })
        self.assertEqual(
            release.parse_preparation([result["completion_comment"]], VERSION), self.api.preparation
        )
        self.assertEqual(
            release.marked_json(result["authorization_comment"], release.AUTHORIZATION_MARKER),
            release.marked_json(authorization(), release.AUTHORIZATION_MARKER),
        )
        self.assertEqual(self.api.writes, [])

    def test_post_ci_record_generator_blocks_failed_newer_run_and_moved_main(self):
        for evidence, reason in (
            ({"main_sha": OTHER, "workflow_runs": [track_run()]}, "Remote main evidence"),
            ({
                "main_sha": PREPARED,
                "workflow_runs": [track_run(), track_run(attempt=2, conclusion="failure")],
            }, "CI must pass"),
        ):
            with self.subTest(evidence=evidence), self.assertRaisesRegex(release.Blocked, reason):
                release.fast_track_records(TRACK_CANDIDATE, 12, PREPARATION_ISSUE, evidence)

    def test_record_generation_rejects_unrelated_or_normalized_green_run(self):
        for run in (
            ci_run(),
            track_run(path=".github/workflows/publish-release.yml"),
            track_run(head_repository={"full_name": "fork/tackbar"}),
        ):
            with self.subTest(run=run), self.assertRaisesRegex(release.Blocked, "raw SonarQube runs"):
                release.fast_track_records(TRACK_CANDIDATE, 12, PREPARATION_ISSUE, {
                    "main_sha": PREPARED, "workflow_runs": [run],
                })


class LocalFastTrackCandidateTests(unittest.TestCase):
    def setUp(self):
        historical_start = DELIVERY_CHANGELOG.index(f"## {PRIOR_VERSION}")
        candidate_start = DELIVERY_CHANGELOG.index(f"## {VERSION}")
        previous = DELIVERY_CHANGELOG[:candidate_start] + DELIVERY_CHANGELOG[historical_start:]
        self.changelogs = {
            TRACK_BASE: previous,
            TRACK_IMPLEMENTATION: previous,
            PREPARED: DELIVERY_CHANGELOG,
        }
        self.parents = {PREPARED: TRACK_IMPLEMENTATION, TRACK_IMPLEMENTATION: TRACK_BASE}
        self.paths = ["CHANGELOG.md"]

    def git(self, command, *args):
        if command == "show":
            return self.parents[args[-2]] + "\n"
        if command == "diff":
            return "\0".join((*self.paths, ""))
        raise AssertionError(f"Unexpected git command {command}.")

    def check(self, candidate=TRACK_CANDIDATE, **kwargs):
        with (
            patch.object(release, "git_output", side_effect=self.git),
            patch.object(release, "read_changelog", side_effect=self.changelogs.__getitem__),
        ):
            return release.check_local_candidate(candidate, **kwargs)

    def test_valid_two_commit_changelog_and_history(self):
        self.assertEqual(self.check(retry=False), PRIOR_VERSION)

    def test_valid_correction_can_preserve_provisional_entry(self):
        self.changelogs[TRACK_BASE] = self.changelogs[TRACK_IMPLEMENTATION] = DELIVERY_CHANGELOG
        self.paths.clear()
        self.assertEqual(self.check(retry=True), PRIOR_VERSION)
        with self.assertRaisesRegex(release.Blocked, "initial or correction state"):
            self.check(retry=False)

    def test_merge_parent_and_extra_preparation_file_are_blocked(self):
        self.parents[PREPARED] = f"{TRACK_IMPLEMENTATION} {OTHER}"
        with self.assertRaisesRegex(release.Blocked, "single-parent"):
            self.check()
        self.parents[PREPARED] = TRACK_IMPLEMENTATION
        self.paths.append("unrelated.txt")
        with self.assertRaisesRegex(release.Blocked, "may change only that file"):
            self.check()

    def test_historical_edit_and_scope_drift_are_blocked(self):
        self.changelogs[PREPARED] = DELIVERY_CHANGELOG.replace("Old text.", "Edited history.")
        with self.assertRaisesRegex(release.Blocked, "historical changelog"):
            self.check()
        self.changelogs[PREPARED] = DELIVERY_CHANGELOG
        with self.assertRaisesRegex(release.Blocked, "single delivery Issue"):
            self.check(replace(TRACK_CANDIDATE, delivery_issue=999))


class GitChangelogReadTests(unittest.TestCase):
    def test_reads_exact_utf8_from_tracked_blob(self):
        with tempfile.TemporaryDirectory() as directory:
            git = ["git", "-C", directory, "-c", "user.name=Tests", "-c", "user.email=test@example.com"]
            subprocess.run([*git, "init", "--quiet", "--object-format=sha1"], check=True, capture_output=True)
            with patch.dict(os.environ, {"GIT_DIR": str(Path(directory) / ".git")}):
                for content in ("Línea\r\n\n".encode("utf-8"), b"no final newline", b"\xff"):
                    with self.subTest(content=content):
                        blob = subprocess.run(
                            [*git, "hash-object", "-w", "--stdin"], input=content, check=True, capture_output=True
                        ).stdout.strip()
                        tree = subprocess.run(
                            [*git, "mktree"], input=b"100644 blob " + blob + b"\tCHANGELOG.md\n",
                            check=True, capture_output=True,
                        ).stdout.decode("ascii").strip()
                        commit = subprocess.run(
                            [*git, "commit-tree", tree, "-m", "Test fixture"], check=True, capture_output=True
                        ).stdout.decode("ascii").strip()
                        if content == b"\xff":
                            with self.assertRaisesRegex(release.Blocked, "Cannot read UTF-8"):
                                release.read_changelog(commit)
                        else:
                            self.assertEqual(release.read_changelog(commit).encode("utf-8"), content)
                with self.assertRaisesRegex(release.Blocked, "complete CHANGELOG.md blob"):
                    release.read_changelog("0" * 40)

    def test_rejects_an_invalid_object_id_before_git(self):
        with patch.object(release.subprocess, "run") as git:
            with self.assertRaisesRegex(release.Blocked, "complete lowercase commit SHA"):
                release.read_changelog("HEAD")
            git.assert_not_called()

    def test_rejects_wrong_object_type_and_invalid_batch_framing(self):
        for reply in (
            b"a" * 40 + b" tree 3\nabc\n",
            b"a" * 40 + b" blob 4\nabc\n",
            b"a" * 40 + b" blob 3\nabc",
            b"a" * 40 + b" blob 3\nabc\nextra",
        ):
            with (
                self.subTest(reply=reply),
                patch.object(release.subprocess, "run", return_value=subprocess.CompletedProcess([], 0, reply)),
                self.assertRaisesRegex(release.Blocked, "complete CHANGELOG.md blob"),
            ):
                release.read_changelog(PREPARED)


class FastTrackInputTests(unittest.TestCase):
    def run_cli(self, command, arguments, data):
        with (
            patch.object(release.sys, "argv", ["release_publication.py", command, *arguments]),
            patch.object(release.sys, "stdin", io.TextIOWrapper(io.BytesIO(data))),
            patch.object(release.sys, "stdout", new_callable=io.StringIO) as stdout,
            patch.object(release, "github_from_environment") as github,
        ):
            result = release.main()
            github.assert_not_called()
            return result, stdout.getvalue()

    def test_approval_preserves_exact_utf8_body_from_stdin(self):
        body = "Aprobación revisada\r\n\r\nCriterio.\r\n"
        result, output = self.run_cli("fast-track-approval", [VERSION, NAME, str(DELIVERY_ISSUE)], body.encode("utf-8"))
        self.assertEqual(result, 0)
        self.assertEqual(
            release.marked_json(output, release.FAST_TRACK_APPROVAL),
            release.fast_track_approval(DELIVERY_ISSUE, VERSION, NAME, body),
        )

    def test_approval_rejects_missing_or_non_utf8_stdin(self):
        for body, reason in ((b"", "Missing delivery Issue body"), (b"\xff", "Cannot read UTF-8")):
            with self.subTest(body=body):
                result, output = self.run_cli("fast-track-approval", [VERSION, NAME, str(DELIVERY_ISSUE)], body)
                self.assertEqual(result, 1)
                self.assertIn(reason, output)

    def test_record_command_reads_one_json_object_from_stdin(self):
        evidence = {"main_sha": PREPARED, "workflow_runs": [track_run()]}
        payload = {
            "candidate_markdown": release.format_record(release.FAST_TRACK_CANDIDATE, asdict(TRACK_CANDIDATE)),
            "evidence": evidence,
        }
        with patch.object(release, "check_local_candidate") as check:
            result, output = self.run_cli(
                "fast-track-records", ["12", str(PREPARATION_ISSUE)], json.dumps(payload).encode("utf-8")
            )
        self.assertEqual(result, 0)
        check.assert_called_once_with(TRACK_CANDIDATE)
        self.assertEqual(json.loads(output), release.fast_track_records(TRACK_CANDIDATE, 12, PREPARATION_ISSUE, evidence))

    def test_records_rejects_missing_or_malformed_envelope_before_candidate_check(self):
        for data in (b"", b"{", b"[]", b"{}", b'{"candidate_markdown": 123, "evidence": {}}',
                     b'{"candidate_markdown": "example", "evidence": {}, "evidence": {}}'):
            with self.subTest(data=data), patch.object(release, "check_local_candidate") as check:
                result, output = self.run_cli("fast-track-records", ["12", str(PREPARATION_ISSUE)], data)
                self.assertEqual(result, 1)
                self.assertIn("BLOCKED", output)
                check.assert_not_called()


if __name__ == "__main__":
    unittest.main()
