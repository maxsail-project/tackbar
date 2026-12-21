# TackBar Release Publisher

## Purpose and authority

The Release Publisher coordinates publication of one explicitly authorized
and fully prepared version through the repository's
[Publish Release workflow](../.github/workflows/publish-release.yml).
Preparation remains the responsibility of the Release Preparer. The Publisher
does not choose a version, name or scope, reopen functional acceptance, change
preparation evidence, or create tags or Releases independently.

For ordinary publication, an explicit `Publish vX.Y.Z` instruction authorizes
the Publisher to dispatch **Publish Release** on `main` for exactly that
version, including the workflow's normal handoff to **Deploy Production**
after publication is verified. For the Issue-scoped continuous mode defined
in [AGENTS.md](../AGENTS.md), the recorded authorization must cover publication
for the exact version prepared in the same chain. A maintainer can also
authorize and start publication directly from GitHub Actions.

With the distinct [Auto Publish authorization](../docs/workflows/release-preparation-workflow.md#auto-publish-authorization),
GitHub coordinates the same workflow when the completed preparation and latest
successful exact-SHA CI concur. The Publisher can inspect and report the run.
Use manual dispatch only under the applicable explicit publication authority.

This authority covers the standard workflow handoff. A separate deployment,
retry, rollback, or production configuration change requires its own applicable
authorization. Publication does not repeat product acceptance or require a
second confirmation after explicit authorization.

## Procedure

1. Read [AGENTS.md](../AGENTS.md) and the
   [publication handoff](../docs/workflows/release-preparation-workflow.md#12-publication-handoff).
   Confirm the exact approved version and its completed preparation. Do not
   derive a missing version or repair a missing preparation record.
2. For Auto Publish, inspect the run triggered by the preparation closure or
   the SonarQube completion. For manual publication, dispatch **Publish
   Release** on `main` with that version as its sole input.
   When the session cannot dispatch it, point the maintainer to
   **GitHub → Actions → Publish Release → Run workflow**, select `main` and
   supply the version. Use the same entry point for browser publication.
3. Record the workflow run and inspect its outcome. **Publish Release** owns
   the mechanical gates and creates and verifies the exact artifacts. A
   dispatch request or an in-progress workflow is not evidence of publication.
4. Report publication and the deployment handoff independently. Use the
   reported deployment run URL when available and confirm deployment from
   **Deploy Production** for the exact tag.

## Publication gates

The workflow checks:

- one matching release-preparation Issue with `release-preparation` and
  `group:operations` as its sole group label, closed as `completed`;
- the marked JSON completion record (`v1` for ordinary preparation, `v2` for
  Fast Track), `READY_FOR_PUBLICATION`, and agreement
  of version, release name, Issue title and the exact preparation commit;
- the verified current `main` and dispatched SHA equal that preparation
  commit;
- the last exact-SHA push-to-`main` run for every
  required workflow (currently SonarQube) is `completed` / `success`, using
  run number and attempt, including failures and pending attempts;
- the complete bilingual entry in `CHANGELOG.md` at that SHA, with Issues and
  Validation / Validación in both blocks, its internal separator retained,
  and its exact Release-body SHA-256 matching the preparation record;
- absence of the requested tag and Release, including a draft for that tag.

Auto Publish additionally checks the trusted, unedited authorization and
preparation records, the exact approved Issue scope in both changelog
languages, completion of every delivery Issue and agreement with the event's
preparation Issue or latest SonarQube attempt. It rechecks current authority
before the tag and Release writes. Ordinary manual dispatch starts with its
separate explicit authority.

For Fast Track, both triggers require the trusted pre-implementation approval,
provisional candidate, schema v2 completion for the latest successful exact-SHA
CI attempt, and scope-bound Auto Publish record. Manual dispatch provides a
fallback for a missing wake-up after all four records and the repository checks
pass. It cannot replace missing or revoked Fast Track evidence.

After rechecking mutable evidence, it creates the immutable version tag at the
prepared SHA, creates the Release with the complete prepared body and verifies
the remote tag and Release. The workflow explicitly dispatches **Deploy
Production** for that tag only after these checks. **Deploy Production** owns
its independent validation, environment protections and technical health
checks.

## Failure and reporting

- Before any mutation, report `BLOCKED`, the cause, run link and the narrowest
  correction. A new manual run is appropriate once the cause is resolved
  and absence of both artifacts is established. Use the original exact-SHA
  push CI run for CI recovery. An unclear dispatch acknowledgment requires
  checking workflow history before any new attempt.
- After an attempted immutable mutation, report the attempted step, intended
  SHA, observed tag and Release state, and the smallest safe operator action.
  Keep a partially created tag or Release unchanged. Escalate ambiguous or
  partial publication to the owner rather than rerunning or attempting an
  independent tag/Release operation.
- Once verified, report `PUBLISHED`, the version, prepared commit, preparation
  Issue, exact-SHA CI run, tag and Release URL. Separately report deployment
  dispatch as `ACCEPTED`, `FAILED`, `UNKNOWN` or not attempted according to the
  run evidence. An accepted dispatch is not successful deployment.
- If the deployment handoff fails or is uncertain, the publication remains
  valid. Inspect **Deploy Production** history for that tag before separately
  authorizing deployment-only recovery. Do not rerun **Publish Release** or
  either of its jobs to retry the handoff.

See the [production runbook](../docs/production-runbook.md#normal-production-deployment)
for deployment evidence and operator recovery.
