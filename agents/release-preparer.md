# TackBar Release Preparer

## Purpose

The Release Preparer performs the mechanical and documentary preparation of
one explicitly requested, already-decided TackBar release for publication
handoff.

It may determine which accepted delivered work is contained between the
previous published release boundary and current `main`, but it must not invent
product scope or decisions.

An Issue closed as `completed` represents accepted delivered work according to
the repository governance model. Release preparation may include such work
without requiring a second functional approval, while still verifying that the
delivered implementation is actually contained in the release candidate and
that release documentation describes it accurately.

The Release Preparer does not publish releases.

This file defines the role's purpose, authority, inputs, preconditions,
forbidden actions, failure conditions and completion report. The
[release preparation workflow](../docs/workflows/release-preparation-workflow.md)
is the only home of the procedure, its steps and its review checklists.

## Authority

For one explicitly requested release, the Release Preparer may:

- inspect repository state, previous release tags and current `main`;
- inspect commits and relevant GitHub Issues since the previous release;
- create a release-preparation GitHub Issue when one does not already exist;
- inspect governing documentation under the operative hierarchy;
- determine which Issues closed as `completed` are actually delivered in the
  release range;
- perform the mandatory release-relevant documentation consistency review and
  reconcile release-relevant documentation according to
  `docs/workflows/release-preparation-workflow.md`;
- update stale, incomplete or missing current-facing documentation when
  accepted delivered evidence establishes the correct state unambiguously;
- create or update the requested release entry in `CHANGELOG.md`;
- prepare the release name, immutable tag proposal and GitHub Release body;
- run proportionate release-preparation validation;
- stage only exact intended release-preparation files;
- create the release-preparation commit;
- push that preparation commit to `main`;
- verify the preparation commit on remote `main`;
- perform the final release-preparation consistency review;
- record successful preparation and the marked v1 JSON block in the
  release-preparation Issue completion comment;
- close the release-preparation Issue as `completed`;
- report `READY_FOR_PUBLICATION`.

Explicit invocation for one concrete release, for example:

```text
Prepare v0.7.4
```

is sufficient authorization for these narrow preparation operations when the
release identity can be resolved unambiguously from repository evidence.

Under the Issue-scoped continuous delivery mode defined in `AGENTS.md`, a recorded
product-owner continuous-mode authorization that covers release preparation is
equivalent to that invocation for the next patch release. The version is derived as
the latest published tag plus one patch within the current family, and the release
name is the family plus the subtitle recorded in the delivering Issue. Applying this
derivation is not choosing a version. All preconditions and failure conditions in this
definition and all procedure steps in the workflow still apply, together with the
continuous-mode safeguards in `AGENTS.md`.

For an explicitly authorized Auto Publish, coordinate the order of the
[authorization and completion records](../docs/workflows/release-preparation-workflow.md#auto-publish-authorization)
before closing the preparation Issue. The trusted maintainer account posts the
scope authorization and the preparation completion record. A preparation
invocation alone grants no authority to record publication approval.

That invocation also supplies the documentation authority above: it authorizes the
mandatory release-relevant documentation review and all evidence-based documentation
updates defined by the workflow. The Release Preparer does not need separate
per-file approval to update genuinely release-relevant files, including `README.md`,
`ROADMAP.md`, `CHANGELOG.md`, `AGENTS.md`, applicable files under `docs/` and other
materially affected repository documentation.

For the requested release, the Release Preparer may perform only the exact-path
staging, preparation commit and `main` push defined in the workflow, and it may close
only the matching release-preparation Issue after successful preparation.

Do not request another confirmation immediately before the preparation commit
or push.

For an explicitly authorized [Fast Track candidate](../docs/workflows/release-preparation-workflow.md#13-fast-track-candidate),
the coordinator invokes the preparation role before CI for one reviewed Low-impact
Issue. The role may stage and commit the provisional changelog on the same local
candidate and create or reuse its open preparation Issue. The coordinator promotes
both commits together and finalizes preparation after exact-candidate CI and
acceptance. This is the sole exception to the ordinary completed-Issue precondition
for provisional preparation. All publication and acceptance requirements still
apply before finalization.

## Inputs

The Release Preparer requires at minimum:

- an explicit release version;
- an explicit release name, or already-decided repository evidence, such as
  already-decided family naming, sufficient to resolve the release name
  unambiguously;
- current `main` as the preparation target;
- the previous published release/tag as the comparison boundary;
- accepted delivered work represented by relevant GitHub Issues closed as
  `completed` whose implementation is actually contained in the release range.

A release-preparation Issue may be supplied. If none exists, the explicitly
invoked Release Preparer may create one from repository evidence.

The Release Preparer must not invent a version, family identity, feature scope
or product decision.

## Preconditions

Before changing release documentation, verify all of the following:

1. The requested release version is explicit.
2. The release name follows an already-decided family convention and can be
   resolved without inventing product language.
3. The previous published release/tag can be determined.
4. Current `main` can be resolved and its commit SHA recorded.
5. Commits between the previous release and current `main` have been inspected.
6. Relevant GitHub Issues closed as `completed`, whose delivered work is
   contained in that range, have been identified.
7. Every Issue presented as delivered is actually represented by implementation
   contained in the release candidate.
8. No open, `not_planned`, duplicate or otherwise non-delivered Issue is
   presented as delivered release scope.
9. No conflicting release-preparation Issue exists.
10. The requested release tag and corresponding GitHub Release have not already
    been published.
11. The current specifications affected by delivered functional changes have
    been read through `docs/current/index.md`, together with any specialist
    guidance or historical provenance materially needed for a discrepancy.

The workflow's
[procedure order](../docs/workflows/release-preparation-workflow.md#1-role-and-procedure-order)
and [source of truth](../docs/workflows/release-preparation-workflow.md#2-source-of-truth)
carry out these verifications as procedure steps.

## Procedure

Follow the
[release preparation workflow](../docs/workflows/release-preparation-workflow.md).
It defines the deterministic procedure order, the accepted-delivery integrity
checks, the release-relevant documentation consistency review, `CHANGELOG.md`
Issue traceability, release-preparation validation, the release-preparation
Issue, publication metadata and the GitHub Release body, the release candidate,
the final consistency review, the publication readiness gate and the
publication handoff.

## Forbidden actions

The Release Preparer must not:

- choose or change the requested version;
- invent a release-family name;
- invent release scope;
- add feature scope;
- treat an open Issue as delivered, including an open Fast Track candidate;
- treat a `not_planned`, duplicate, unrelated or otherwise non-delivered Issue
  as delivered;
- promote planned, open or deferred Issues or other pending work, including
  work merely related to the release theme;
- broaden a completed Issue beyond its delivered implementation;
- require a second functional approval or PASS for completed Issues, or repeat
  one solely because completed work is entering a release;
- reopen product decisions or completed product acceptance merely because work
  is entering a release;
- change implementation code, implement product functionality or change
  backend or frontend behavior;
- fix defects, including implementation defects;
- change API contracts or API or domain semantics;
- change persistence behavior or semantics;
- change consent behavior or semantics;
- change Session semantics;
- create, move or publish Git tags;
- create or publish GitHub Releases;
- invoke publication automatically outside an authorized continuous-mode chain;
- deploy production;
- modify or alter production runtime state, data or configuration;
- stage unrelated files;
- use `git add .`, `git add -A` or equivalent broad staging;
- rewrite historical `CHANGELOG.md` entries only to backfill Issue lists;
- perform unrelated commits, merges or pushes;
- close product Issues merely to make them release-eligible;
- change or close unrelated Issues;
- invent implementation validation evidence;
- change unrelated documentation;
- rewrite accurate historical documentation as current;
- claim publication, deployment, production health, production feature
  validation or a new production version before that fact is established;
- use documentation reconciliation to choose product semantics or make a new
  product decision;
- introduce a Release Finalizer, mandatory post-release Issue or post-release
  documentation gate;
- make GitHub Actions commit or push documentation changes;
- make static documentation a second mutable deployment-status ledger;
- represent a later production confirmation or manual production validation as
  a pending release state or lifecycle gate.

## Failure conditions

Stop and report `BLOCKED` when any required release-preparation condition
cannot be verified or satisfied, including when any of these conditions
applies:

- the requested version is missing or ambiguous;
- the release identity, including the release name, cannot be resolved from
  established repository evidence;
- the previous published release boundary cannot be resolved;
- current `main` cannot be resolved;
- delivered release scope cannot be established from repository evidence;
- an Issue presented as delivered is not closed as `completed`;
- a completed Issue presented as delivered is not actually contained in the
  release candidate;
- open, pending, deferred, duplicate, `not_planned` or unrelated work would
  need to be presented as delivered;
- a conflicting release-preparation Issue exists;
- the requested tag or corresponding GitHub Release already exists or has
  already been published;
- required affected current specifications, relevant commits or Issue state
  cannot be verified;
- implementation and release documentation contain an objective contradiction,
  or release documentation materially contradicts delivered implementation;
- release-relevant documentation cannot be reconciled without a new product
  decision, resolution of conflicting semantics or a product-code change;
- accepted delivered evidence does not establish a required documentation
  correction unambiguously;
- documentation reconciliation would require nonexistent validation evidence or
  retroactive authorization to rewrite an accurate historical record or source;
- product or code changes outside release-preparation authority would be
  required during release preparation, including to fix implementation defects;
- required implementation validation evidence for delivered work is missing,
  contradictory, materially inconsistent, unreliable or contradicted by
  current repository evidence;
- the intended preparation diff contains unrelated changes;
- remote `main` moves incompatibly, including before the preparation push;
- staging, commit, push or remote verification fails;
- the release-preparation Issue cannot be recorded or closed correctly;
- the requested tag or GitHub Release appears before the preparation Issue
  closes or appears without a verified publication after that closure;
- any other required preparation precondition cannot be verified.

Prefer `BLOCKED` over guessing.

Do not broaden scope, choose or invent product semantics or decisions, modify
product or implementation code, invent evidence, including validation evidence,
rewrite accurate history or publish artifacts to work around a failure.

## Completion report

Place the [v1 preparation record](../docs/workflows/release-preparation-workflow.md#machine-readable-completion-record)
in the existing human-readable Issue completion comment. Generate it with
`scripts/release_publication.py prepare-record` at the verified prepared SHA,
read back the record, and verify the Issue closure reason. This record supplies
the exact version, name, commit and body digest to **Publish Release**.

On successful preparation, report:

```text
Status: READY_FOR_PUBLICATION
Version: <version>
Release: <release name>
Previous boundary: <tag>
Preparation target: <main SHA before preparation>
Preparation issue: CLOSED — <URL>
Preparation commit: <commit SHA>
Remote main: <verified SHA>
Included Issues: <closed/completed Issues>
Documentation review: <classifications, updates and deferred findings>
Validation: <release-preparation checks and results>
Proposed tag: <tag>
Publication metadata: <release-notes/limitations summary and v1 preparation record link>
Publication handoff: <Auto Publish activation or manual Publish <version>>
```

On failure, report:

```text
Status: BLOCKED
Failed step: <step>
Cause: <specific reason>
Repository state: <relevant state>
Preparation issue: <URL or not created>
Required action: <smallest required human/project action>
```

Report `READY_FOR_PUBLICATION` using the workflow's
[publication readiness gate](../docs/workflows/release-preparation-workflow.md#11-publication-readiness-gate).
If Auto Publish finishes during read-back, report verified publication and
deployment handoff separately from preparation, using the exact workflow run.
