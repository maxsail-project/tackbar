# Release Preparation Workflow

This document defines the reusable TackBar workflow for preparing a release for
publication handoff: how an already-delivered set of changes is prepared for
publication.

It applies after the intended release functionality has been implemented,
reviewed, validated as required and represented by GitHub Issues closed as
`completed`.

Release preparation is a documentation, traceability, validation and
publication-preparation activity. It is not a feature-development phase;
completed work enters it under the accepted delivery boundary in section 3.

The [Fast Track candidate procedure](#13-fast-track-candidate) explicitly
authorizes provisional preparation before that boundary for one eligible Issue.

## 1. Role and procedure order

[`agents/release-preparer.md`](../../agents/release-preparer.md) defines the
Release Preparer's purpose, authority, inputs, preconditions, forbidden
actions, failure conditions and completion report, including the
continuous-mode derivation of version and release name and the documentation
authority that invocation supplies. This workflow is the only home of the
procedure, its steps and its review checklists.

Use this deterministic order:

1. Read and inspect the sources in section 2.

2. Resolve and validate the requested version and release name.

3. Determine and record the previous published release boundary.

4. Resolve current `main` and record its commit SHA.

5. Inspect commits between the previous release and current `main`.

6. Identify the GitHub Issues closed as `completed` whose delivered work is
   actually contained in that range (section 4).

7. Verify that open, `not_planned`, duplicate or unrelated Issues are not being
   treated as delivered release scope.

8. Locate the matching release-preparation Issue or, when none exists, create
   one from repository evidence; record its contents and apply and verify its
   labels as section 7 defines.

   Every role [precondition](../../agents/release-preparer.md#preconditions)
   must be verified before step 9 changes release documentation. Steps 1 to 8
   carry out most of those checks; a precondition without its own step, such
   as precondition 10, is verified at that point.

9. Perform the mandatory release-relevant documentation consistency review,
   classify every release-relevant document reviewed and any distinct finding
   within it, and reconcile documentation according to section 5. If any
   document or finding is classified `BLOCKED`, stop under the role's failure
   conditions.

10. Create or update the requested release entry in `CHANGELOG.md`, preserving
    its established bilingual structure (section 5, *Changelog*).

11. Add the required flat `### Issues` list to each self-contained language
    block of the new release entry (section 5, *Changelog*).

12. Prepare publication metadata according to section 8.

13. Run validation proportionate to the release preparation and report only
    checks actually executed (section 6).

14. Prepare the release candidate according to section 9: review the diff,
    verify delivered scope, stage, commit, push and verify remote `main`.

15. Perform the final release-preparation consistency review in section 10.

16. If the final preparation review passes, record the distinct
    [Auto Publish authorization](#auto-publish-authorization) first when the
    owner has opted in. Record the completed preparation result and marked
    JSON record in one release-preparation Issue completion comment, then
    close the Issue as `completed` (section 7).

17. Verify that:

    - the release-preparation Issue is closed as `completed`;
    - the completion comment contains the expected v1 preparation record;
    - the release-preparation Issue carries `release-preparation` and
      `group:operations` as its only `group:*` label;
    - remote `main` still contains the exact preparation commit;
    - the requested tag and Release were absent before closing. If Auto
      Publish ran before read-back, verify the exact artifacts in the
      **Publish Release** run. Escalate partial or unexplained artifacts.

18. Report `READY_FOR_PUBLICATION` when the publication readiness gate in
    section 11 is met. Publication follows section 12.

## 2. Source of truth

Before making release-preparation changes:

1. Read `AGENTS.md`.
2. Read `agents/release-preparer.md`.
3. Read this workflow.
4. Read `docs/ai-development-guidelines.md`.
5. Use `docs/current/index.md` to read the specifications affected by the
   delivered changes; read specialist guidance and historical provenance only
   when materially needed for the review (role precondition 11).
6. Read other relevant governing documentation referenced by `AGENTS.md` and
   all governing repository instructions applicable to the delivered changes.
7. Perform the inspections of current `main`, the commit range, the completed
   GitHub Issues and the release-preparation Issue in section 1, steps 4 to 8.
8. Inspect the relevant implementation and tests when needed to verify release
   traceability or documentation accuracy.

When the review concerns production deployment semantics or status, also
inspect `docs/production-runbook.md`, `.github/workflows/deploy-production.yml`
and `scripts/deploy-production.sh`. The workflow execution, rather than a
mutable statement in repository prose, provides authoritative deployment
evidence.

Documentation must describe behavior that is actually delivered.

Do not promote planned, deferred, open, duplicate or `not_planned` work merely
because it is related to the release theme.

## 3. Accepted delivery boundary

The accepted-delivery principle is defined in the role file's
[Purpose](../../agents/release-preparer.md#purpose). Any required
implementation review, automated validation and manual validation are
considered complete before an Issue is closed as `completed`.

Release preparation still verifies release integrity.

For each completed Issue included in a release, the Release Preparer must
confirm that:

- its delivered implementation is actually contained in the release candidate;
- release documentation, including its release description, accurately
  represents and is consistent with its delivered behavior;
- it is not interpreted more broadly than its actual delivered scope;
- it has not been superseded by contradictory repository evidence.

The Release Preparer must also confirm that:

- pending or non-delivered Issues are not presented as delivered;
- no objective contradiction exists between delivered implementation,
  the affected current specifications and the prepared release description.

If objective evidence shows that a completed Issue is not actually represented
by the release candidate, that its implementation and documentation are
materially inconsistent, or that such a contradiction exists, stop and report
`BLOCKED`.

Reopening product decisions or completed product acceptance merely because
completed work is entering a release is a forbidden action in the role file.

## 4. Establish delivered release scope

Determine the release contents from repository evidence:

- the previous published release boundary;
- current `main`;
- commits between that boundary and current `main`;
- implemented code;
- relevant tests and recorded validation evidence;
- GitHub Issues closed as `completed` whose delivered work is contained in that
  range;
- affected authoritative `docs/current/` specifications;
- the release-preparation Issue when available.

Open Issues are pending/proposed work. Which Issues may be presented as
delivered is governed by role preconditions 7 and 8 and the role's forbidden
actions: only a completed Issue whose delivered implementation is actually
contained in the candidate.

Do not infer release scope solely from Issue titles, labels, Project ordering,
release themes or proximity in time, and do not use GitHub Project ordering as
release scope.

If delivered scope cannot be established from repository evidence, the role's
failure conditions apply.

## 5. Mandatory release-relevant documentation consistency review

Before `READY_FOR_PUBLICATION`, review all documentation genuinely affected by
the combined release. This release-wide review is mandatory and is not limited
to files named by individual completed Issues.

Issue-level documentation-impact notes are advisory input. Inspect them, but do
not treat them as either exhaustive or as a restriction on this release-wide
responsibility or on release-relevant reconciliation.

The review may include affected current specifications and genuinely
release-relevant `README.md`, `ROADMAP.md`, `CHANGELOG.md`, `AGENTS.md`,
workflows and guidelines under `docs/`, and other repository documentation
materially affected by the release. Historical requirements and decisions are
reviewed when a specific provenance or discrepancy question warrants it. Do not
expand the review into arbitrary unrelated documentation.

Use only accepted delivered evidence to establish the correct documentation
state:

- completed Issues;
- the implementation actually contained in the release candidate;
- tests and recorded validation;
- affected authoritative `docs/current/` specifications;
- closed decisions or preserved historical sources when materially needed to
  explain provenance, supersession or a discrepancy.

Assign one classification to every release-relevant document reviewed, and to
any distinct finding within it, and record the classification in the
release-preparation Issue or preparation report:

- `CURRENT`: the documentation already states the accepted current behavior;
- `UPDATE`: current-facing documentation is stale, incomplete or missing, and
  accepted evidence establishes the correction unambiguously;
- `HISTORICAL — PRESERVE`: the documentation accurately records behavior,
  validation or a decision at an earlier point, must remain historical and
  must not be rewritten as if it were current;
- `POST-DEPLOYMENT — DEFER`: the fact can only be established after publication
  or deployment and must not be claimed during preparation;
- `BLOCKED`: reconciliation would require a new product decision, resolution of
  conflicting semantics, retroactive authorization to rewrite history, a
  product-code change or validation evidence that does not exist.

Apply every `UPDATE` as part of preparation under the role's documentation
authority. Examples include an affected current specification that omits an
accepted delivered change, release-specific wording in `README.md` or
`ROADMAP.md` (both are intentionally version-independent and point to GitHub
Releases), stale operational guidance or a roadmap that still presents delivered
evolution as pending. Preserve accurate historical (versioned) requirements and
decisions.

For `HISTORICAL — PRESERVE`, keep and retain the accurate historical source
or record unchanged and, when necessary, update the affected current
specification instead. Old requirements, manual validation records, release
decisions and historical changelog entries do not become false merely because
later behavior evolved.

For `POST-DEPLOYMENT — DEFER`, unless the fact already exists independently
before preparation and is relevant, record the deferred fact and do not claim
that the release is deployed, production health has passed, manual production
feature validation has occurred or production is running the new version. A
deferred fact does not by itself block `READY_FOR_PUBLICATION`.

For `BLOCKED`, stop under the role's failure conditions. Release preparation
may correct documentation only when accepted evidence clearly establishes which
current-facing wording is stale and what the correction is.

Release preparation must not use documentation changes to justify unintended
implementation.

### Current functional-specification route

Use the [domain index](../current/index.md) to identify each current functional
specification genuinely affected by the combined release. Read those
specifications and any cross-domain contract they change, not every domain file
by default; do not require all eight specifications or all historical release
chapters for a routine release. The affected `docs/current/` specifications
govern present functional behavior.

Versioned requirements and decisions remain accessible and preserved
provenance. Consult them when a specific ambiguity, supersession question,
durable rationale, historical claim or contradiction requires investigation;
they are not routine reconciliation inputs or competing current functional
authorities, and their blanket reading or reconciliation is not required for a
routine release. Preserve accurate historical wording. Closed durable
decisions, where relevant, remain evidence of rationale rather than a second
mutable current functional specification.

Trace each included, completed product Issue through its approved scope,
delivered candidate commits, relevant code and tests, recorded validation and
the affected current specification, and verify that its approved scope is
actually contained in the candidate and described accurately. A completed Issue
represents accepted delivery; this check verifies release inclusion and
accurate documentation, not a second functional approval. Open Issues and
code-only behavior or observations do not establish a new product contract or
approve new product semantics.

For an explicitly approved functional-contract change in an implementation
increment governed by the prospective `AGENTS.md` policy, verify that the
increment updated the necessary code, directly relevant regression tests and
the affected `docs/current/` specification together. Earlier accepted
increments are not retroactively required to have made that same-increment
edit, but their affected current specification must accurately describe
accepted behavior before release handoff. Record a post-cutover same-increment
omission as a process finding, even if preparation can correct the
specification unambiguously; a later correction does not retroactively make
that increment compliant.

The mandatory release-wide documentation review and its five classifications
still apply. Classify a missing, stale or contradictory current specification
as `UPDATE`, and apply it, only when accepted delivered evidence establishes
the wording as an unambiguous correction that fits this role's narrow
release-relevant documentation authority. Otherwise, including when the
correction requires a new product decision, code change, missing validation or
resolution of materially conflicting evidence, classify it `BLOCKED` and stop
under the role's failure conditions; do not use release preparation to invent
acceptance or silently repair an implementation increment.
Preserve historical versioned requirements/decisions as
`HISTORICAL — PRESERVE` when reviewed and accurate for their time.

Continue the release-wide review of genuinely affected README, ROADMAP,
CHANGELOG, guidelines, runbooks and workflows; Issue-level
documentation-impact notes remain advisory. Before `READY_FOR_PUBLICATION`,
verify the affected current specifications accurately represent accepted
delivered contracts and all required `UPDATE` findings are complete. The
classification, `CHANGELOG.md` content, exact bilingual GitHub Release body,
validation, publication handoff and deployment-evidence rules stay as
specified in this workflow.

### Production deployment evidence

Release preparation and repository documentation must not create a second
mutable source of truth for production deployment state.

- the GitHub Release and immutable tag establish that a release was published;
- successful execution of `.github/workflows/deploy-production.yml` for that
  exact published release is authoritative evidence that it completed the
  standard application deployment path and the workflow-owned technical
  checks; it is not evidence of release-specific manual functional production
  validation;
- the deployment workflow and `scripts/deploy-production.sh` retain
  responsibility for validating the exact immutable release tag and commit,
  building the intended release, publishing the frontend, restarting the
  backend and completing the technical health check;
- `docs/production-runbook.md` should describe the durable production model
  and operational requirements, but static documentation must not become a
  mutable deployment-status ledger;
- documentation must not require a follow-up repository commit merely to
  record a transient deployment-status transition, such as replacing
  `deployment pending` with `deployed`;
- GitHub Actions must not commit or push documentation changes;
- no Release Finalizer, mandatory post-release Issue or post-release
  documentation gate is part of the lifecycle;
- later production confirmations are outside the release lifecycle and must
  not be represented as a pending release state or gate.

Prefer temporally stable wording such as stating that production deployment is
performed from an immutable published release through the production deployment
workflow. A future publication or deployment fact remains
`POST-DEPLOYMENT — DEFER` during preparation.

The normal release lifecycle closes when that workflow succeeds for the exact
published release and its technical health checks pass. Later production
confirmations are operational checks outside the release lifecycle; they do
not create another release gate or state, Finalizer, post-release Issue,
documentation commit, or change to the published GitHub Release or
`CHANGELOG.md` entry. If a confirmation reveals a defect, record it as a Bug
Issue and handle the correction through the normal hot-fix or release process.
Automated production smoke tests using controlled DEMO data or identities are
explicitly deferred future work, not a current release-preparation or
deployment requirement and not part of the current deployment contract.

Future release-preparation metadata, newly prepared `CHANGELOG.md` entries and
GitHub Release bodies MUST NOT use generic transient lifecycle states such as
`Release-ready — production validation pending`, `deployment pending` or
`pending production validation`. They must instead describe delivered
behavior, accepted validation evidence, known limitations and any durable
operational note intrinsic to using the release. Preserve historical published
`CHANGELOG.md` entries and GitHub Releases unchanged.

### Current specifications and preserved decisions

Update the affected `docs/current/` specification when accepted evidence
unambiguously shows that the current functional contract is stale or incomplete.
Preserve explicit non-goals and pending scope. A versioned requirement or
decision that accurately records its historical chapter remains unchanged;
do not rewrite it merely to make it look current. Record new durable rationale
only when the decision is closed, release-relevant, useful and authorized; its
functional rule belongs in the affected current specification. Do not add
speculative rationale or decisions that were never made.

### Pending-work Issues

Open GitHub Issues are the canonical inventory of pending work.

During release preparation:

- preserve open Issues as pending/proposed work;
- report stale or inconsistent Issue state when it affects release integrity.

Product Issues must already have completed their delivery lifecycle. Section 9
verifies that Issues presented as delivered are closed as `completed` and
contained in the release, and section 4 excludes GitHub Project ordering as
release scope. The role file's forbidden actions cover presenting duplicate,
`not_planned` or unrelated Issues as delivered, changing unrelated Issues,
promoting pending work and closing product Issues merely to make them
release-eligible.

### Roadmap

Update `ROADMAP.md` only when necessary to reflect the actual release milestone
or delivered release-family state.

Keep the roadmap high-level.

Do not duplicate detailed requirements, Issue content or changelog content.

Do not modify the roadmap merely because a patch release is being prepared when
the existing roadmap already represents the release-family direction
accurately.

### Changelog

Create or update the requested release entry in `CHANGELOG.md` following the
repository's existing structure and language conventions, preserving its
established bilingual structure.

The entry must:

- describe notable delivered behavior;
- distinguish added, changed or fixed behavior when useful;
- describe preserved semantics when important;
- reference only delivered completed Issues;
- report validation evidence accurately;
- distinguish previous implementation validation from checks executed during
  release preparation;
- include only durable operational notes intrinsic to using the release;
- avoid claiming future or unimplemented work.

The current changelog is bilingual. Every newly prepared release entry must
contain, in each self-contained language block, its own flat `### Issues`
section in this form, while preserving the established release structure:

```markdown
### Issues

- [#63](https://github.com/maxsail-project/tackbar/issues/63) — Generate maneuver analytics when Activity processing completes
- [#64](https://github.com/maxsail-project/tackbar/issues/64) — Preserve map bearing when Analysis Window refits the track
```

Use exactly:

```markdown
- [#<issue number>](https://github.com/maxsail-project/tackbar/issues/<issue number>) — <canonical GitHub issue title>
```

Include only Issues that:

- are closed as `completed`; and
- have delivered work actually contained in the release.

Do not list:

- open Issues;
- Issues closed as `not_planned`;
- duplicate Issues;
- merely related Issues;
- pending, deferred or future work.

Do not add Product/Process subsections, categories, priorities or
release-target metadata to the `### Issues` section.

Rewriting historical `CHANGELOG.md` entries only to backfill Issue references
is a forbidden action in the role file.

## 6. Release-preparation validation

Release-preparation validation is distinct from implementation validation.

The Release Preparer SHOULD reuse recorded implementation validation evidence
from completed Issues and repository history when documenting release
confidence.

The Release Preparer MUST NOT claim or imply that implementation tests or
checks were executed or rerun during release preparation when they were not.

Use a risk-based validation scope appropriate to the preparation changes, and
run only the checks proportionate to the release-preparation work itself.

At minimum, validate:

- release version and name;
- previous published release boundary;
- completed-Issue traceability;
- consistency between release documentation and delivered implementation;
- completion of the mandatory documentation review and classification of every
  release-relevant document and distinct finding;
- completion of every required `UPDATE` and preservation or deferral of the
  other non-blocking classifications;
- absence of pending or unrelated work from delivered release scope;
- `CHANGELOG.md` structure and content;
- bilingual release-entry consistency when applicable;
- final preparation diff;
- repository state;
- `git diff --check`;
- publication metadata;
- absence of premature tag or GitHub Release creation;
- preservation of the production deployment workflow as the authoritative
  deployment evidence without a duplicate mutable documentation ledger;
- absence of a Release Finalizer, mandatory post-release Issue, post-release
  documentation gate or automatic CI documentation commit;
- absence of generic transient production-validation states from future
  release metadata, changelog entries and GitHub Release bodies.

Depending on the release, checks may also include release scope reconciliation
and remote-state verification.

Run focused automated checks when release-preparation changes could affect
executable repository behavior.

Do not automatically rerun the full product regression suite solely because a
release is being prepared. A documentation-only preparation normally does not
require repeating a full product regression suite when the completed Issues
already carry valid implementation validation evidence.

A previous full regression gate may be reported as prior implementation
validation when supported by repository evidence.

If implementation validation evidence for a completed Issue is missing or
otherwise unusable as described in the role's failure conditions, stop and
report `BLOCKED`; do not silently repeat product acceptance instead.

## 7. Release-preparation Issue

Each prepared release must have one matching release-preparation Issue titled
`Prepare <version> <release name>`, for example
`Prepare v0.7.37 Californian — Touch-ready Admin`. The role file's inputs
define when the Issue is supplied or created.

The release-preparation Issue is an audit and work-tracking artifact. It exists
to record the preparation process, not to approve product functionality already
accepted through completed Issues, and it must not invent product scope.

The preparation Issue must record at minimum:

- release version;
- release name;
- previous published boundary;
- current preparation target;
- delivered changes and scope;
- included completed Issues;
- required documentation work;
- required documentation-review work and where its classifications will be
  recorded;
- required release-preparation validation and release-preparation checks;
- validation evidence;
- explicit non-goals;
- publication metadata or a reference to it.

Record these when the Issue is located or created (section 1, step 8); record
items that depend on later steps, such as validation evidence and publication
metadata, when those steps complete.

Whether the Release Preparer creates or locates the preparation Issue, ensure
it carries `group:operations` as its only `group:*` label and
`release-preparation`. Apply whichever of the two is missing, replace any other
`group:*` label with `group:operations`, and leave non-group labels unchanged.
Issue template default labels apply only to the web form, so do not assume that
an Issue created through a connector or API has them. After creating the Issue,
or after locating it, read its labels back and verify both are present; verify
them again before reporting `READY_FOR_PUBLICATION` (section 1, step 17). These
labels classify the preparation Issue only; they do not define release scope
(see section 4).

When release preparation completes successfully, after the final consistency
review in section 10 passes, the Release Preparer must:

1. record the completed preparation result;
2. record the preparation commit SHA;
3. record the verified remote `main` SHA;
4. record the included completed Issues;
5. record the validation actually performed;
6. record the proposed tag and publication metadata;
7. include the v1 JSON record described below in the human-readable completion
   comment;
8. close the release-preparation Issue as `completed`;
9. verify the completion comment and closure reason, together with the other checks in
   section 1, step 17.

### Machine-readable completion record

After verifying the exact preparation SHA on remote `main` and the final
release body, generate the v1 record from that commit with the same extraction
code used at publication. Pass the approved version, the family and subtitle
without the version prefix, and the full verified SHA:

```bash
python3 scripts/release_publication.py prepare-record "$version" "$release_name" "$prepared_sha"
```

Append the complete command output to the existing human-readable completion
comment as its own block. The output has a unique
`<!-- tackbar-release-preparation -->` marker on the line immediately before a
fenced `json` block, with fields `schema_version`, `status`, `version`,
`release_name`, `prepared_sha` and `body_sha256`. Keep one marked record
per Issue, and verify it after posting. If an authorized correction is needed,
correct the existing record and verify it again. The record is evidence of
preparation. It does not authorize publication.

Use this contract for future preparations. Historical preparation Issues do
not require backfill. When a preparation is blocked, leave its Issue open
unless another explicit repository rule requires otherwise.

For Auto Publish, the trusted maintainer account must post the completion record
after the authorization comment and before closing the preparation Issue. Use
the manual fallback under separate explicit publication authority if the
completion comment required an edit.

## 8. Prepare publication metadata

Prepare the following; publication itself follows section 12:

- release version;
- release name;
- proposed immutable Git tag;
- GitHub Release body taken from the complete corresponding `CHANGELOG.md`
  release entry;
- known limitations;
- durable operational notes intrinsic to using the release, when applicable;
- a short deployment or publication checklist when useful.

The newly prepared `CHANGELOG.md` release entry is the authoritative source for
the GitHub Release body. The Release Preparer MUST prepare the publication body
from the complete corresponding bilingual release entry in `CHANGELOG.md`.

The prepared GitHub Release body MUST preserve:

- the complete English release block;
- the complete Spanish release block;
- the separator between the two language blocks;
- all release-section headings;
- Added / Changed or equivalent release sections when present;
- the flat `### Issues` section in each language block;
- Validation / Validación;
- known limitations;
- durable operational notes intrinsic to using the release, when present;
- the exact wording and Markdown structure of the prepared changelog entry.

The Publisher-facing release body MUST NOT:

- summarize the changelog entry, or be generated as a separate concise
  summary;
- shorten it;
- rewrite it;
- editorialize it;
- omit one language;
- omit Issue traceability;
- omit validation or limitations;
- introduce parallel release prose that can drift from `CHANGELOG.md`.

The final `---` used only to separate this release from the next historical
entry in `CHANGELOG.md` is not part of the GitHub Release body.

The internal `---` separating the English and Spanish blocks IS part of the
GitHub Release body.

For schema v1, the extractor reads the tracked UTF-8 bytes at the preparation
SHA. The body starts at the matching version's `##` heading. At a following
release heading it removes the terminal separator boundary
(`LF + --- + LF + LF`), retaining the preceding content newline. For an entry
without a following release heading, the body ends at EOF. The extractor
preserves the rest of the text byte-for-byte, including the language separator,
and computes SHA-256 on those exact UTF-8 bytes. The workflow compares the
computed digest with `body_sha256` and supplies the same body to GitHub.

Publication metadata must not introduce product claims beyond the delivered
completed Issues and current repository evidence.

Before preparation is complete and before reporting `READY_FOR_PUBLICATION`,
the Release Preparer MUST verify that the prepared GitHub Release body is
identical to the corresponding complete `CHANGELOG.md` release entry, excluding
only that terminal changelog separator.

The release-preparation Issue must record either:

- the exact prepared GitHub Release body; or
- an unambiguous statement that the publication body is the complete
  corresponding `CHANGELOG.md` entry at the preparation commit, excluding only
  its terminal separator.

## 9. Prepare the release candidate

After documentation and metadata are prepared:

1. review the intended release-preparation diff for release scope,
   traceability and consistency;
2. verify that every Issue presented as delivered is closed as `completed`, is
   actually contained in the release candidate and is described accurately in
   the release documentation;
3. verify that no pending, unrelated or deferred work is presented as
   delivered;
4. confirm that only release-preparation files are changed;
5. stage only the exact intended files, without the broad staging the role file
   forbids;
6. create the release-preparation commit using repository commit conventions;
7. confirm remote `main` has not moved incompatibly;
8. push only the preparation commit to `main` without force;
9. verify that remote `main` contains the exact preparation commit and record
   its SHA.

Release preparation must remain mechanically separate from product
implementation.

If product-code changes are required to make the release coherent, the role's
failure conditions apply, and its forbidden actions exclude implementing those
fixes during release preparation.

## 10. Final release-preparation consistency review

After the preparation commit is present on remote `main`, perform a final
consistency review.

Verify at minimum:

- the requested version is correct;
- the release name follows the established family convention;
- the previous release boundary is correct;
- the preparation commit is the current remote `main`;
- all Issues presented as delivered are closed as `completed`;
- all included completed Issues are actually represented in the candidate;
- materially included completed Issues are not omitted from release
  traceability;
- open, duplicate, `not_planned`, pending or unrelated work is not presented as
  delivered;
- `CHANGELOG.md` accurately describes the delivered release;
- the prepared GitHub Release body is identical to the complete corresponding
  `CHANGELOG.md` release entry, excluding only the terminal separator used
  between changelog releases;
- both English and Spanish release blocks are present in the publication body;
- Issue traceability and Validation / Validación are present in the publication
  body;
- publication metadata is consistent;
- other modified release documentation is consistent;
- the mandatory documentation review covers the combined release;
- every release-relevant document and distinct finding has been classified;
- every `UPDATE` is complete;
- accurate historical sources are preserved;
- post-publication and post-deployment facts have not been claimed
  prematurely;
- static documentation does not duplicate mutable deployment status and the
  production deployment workflow remains the authoritative deployment evidence;
- no Release Finalizer, mandatory post-release Issue, post-release
  documentation gate or automatic CI documentation commit has been introduced;
- future release metadata contains no generic transient production-validation
  state, and later production confirmations remain outside the release
  lifecycle;
- no `BLOCKED` documentation finding remains;
- validation evidence is represented accurately;
- checks claimed as executed were actually executed;
- no product scope was introduced during release preparation;
- repository state is consistent;
- the preparation diff and commit contain only intended preparation changes;
- the proposed tag does not already exist;
- the corresponding GitHub Release does not already exist;
- production deployment has not occurred as part of preparation.

This is a release-package consistency review.

It is not a second functional approval of completed product Issues.

If any objective inconsistency remains, report `BLOCKED`.

## 11. Publication readiness gate

The release reaches `READY_FOR_PUBLICATION` when all of the following are true:

- delivered release scope has been established from repository evidence;
- all included product Issues, that is all delivered Issues listed for the
  release, are closed as `completed`;
- their implementation is actually contained in the release candidate;
- release documentation is prepared, reconciled, complete and consistent;
- the mandatory release-relevant documentation review is complete;
- every release-relevant document and distinct finding is classified, every
  `UPDATE` is complete and no `BLOCKED` classification remains;
- `CHANGELOG.md` is complete;
- completed-Issue traceability is correct and consistent;
- publication metadata is prepared;
- the GitHub Release body matches the complete corresponding bilingual
  `CHANGELOG.md` release entry exactly, excluding only the terminal changelog
  separator;
- required release-preparation validation has passed;
- the preparation commit is present and verified on remote `main`;
- the final release-preparation consistency review has passed;
- the release-preparation Issue is closed as `completed` and contains one
  verified v1 completion record;
- the proposed release tag and GitHub Release are absent before closing the
  preparation Issue;
- preparation has taken no production action.

The Release Preparer then reports `Status: READY_FOR_PUBLICATION` with the
completion report defined in the role file. When Auto Publish has already
acted on the closure, report the verified publication evidence separately.

There is no additional functional approval gate between successful release
preparation and publication.

No Release Finalizer, post-release Issue, documentation-finalization gate or
follow-up documentation commit is required to reach or preserve this state.

## 12. Publication handoff

The maintainer authorizes publication for one exact prepared version. With
Auto Publish, GitHub can initiate the handoff once preparation and CI are
complete. For manual publication after `READY_FOR_PUBLICATION`, invoke the
[Release Publisher](../../agents/release-publisher.md), for example
`Publish v0.7.38`, or dispatch **Publish Release** directly from GitHub
Actions on `main` with that same version. A recorded publication authorization
under Issue-scoped continuous mode applies only to the version prepared in
that authorized chain.

The Release Publisher coordinates the workflow or points the maintainer to
it when the session cannot dispatch. The workflow validates the preparation
record, exact current main SHA, latest successful exact-SHA push CI, changelog
body and artifact absence. It creates and verifies the immutable tag and
GitHub Release, then explicitly hands off the published tag to the existing
**Deploy Production** workflow. Preparation alone grants no publication or
deployment authority.

Report verified publication independently of deployment dispatch and
completion. The **Deploy Production** workflow history and its health checks
are the authoritative technical deployment evidence for the exact tag.
Publication authorizes the standard handoff. An operator retry or separate
deployment follows the [production runbook](../production-runbook.md#manual-retry-and-operator-fallback)
with applicable separate authorization. GitHub Actions does not commit
deployment status back to the repository.

### Auto Publish authorization

The product owner explicitly approves Auto Publish for one initiating delivery
Issue, the full included Issue scope, the release identity and the standard
deployment handoff. The owner can post the record or expressly authorize the
coordinator to post it in the coordinating session. GitHub authenticates only
the account that posts it. The trust policy for automatic publication is scoped
to `maxsail-project/tackbar` and trusts GitHub user ID `220015775`
(`maxsail-project`). Changing that policy requires a reviewed repository change.
Labels, Issue closure and ordinary comments only provide context.

After the final review of the preparation commit on remote `main`, record the
approval as a comment on the initiating delivery Issue. Use exactly one
`<!-- tackbar-auto-publish -->` marker on its own line immediately before a
fenced JSON object. There must be exactly one trusted marked authorization
across the included delivery Issues. Each listed Issue must already be closed
as `completed`. The two `### Issues` lists in the prepared bilingual entry must
use the canonical Issue link syntax in section 5 and enumerate that same scope.
The `scope_issues` array is sorted numerically. Copy the version, release name,
prepared commit SHA and Release-body digest from the completed preparation data.
`delivery_issue` is the number of the Issue where this comment is posted, and
`preparation_issue` is the separate release-preparation Issue number.

````markdown
<!-- tackbar-auto-publish -->
```json
{
  "schema_version": 1,
  "action": "publish-release-and-dispatch-deploy",
  "status": "APPROVED",
  "version": "v0.7.99",
  "release_name": "Californian — Example subtitle",
  "prepared_sha": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  "body_sha256": "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
  "delivery_issue": 456,
  "preparation_issue": 500,
  "scope_issues": [297, 456]
}
```
````

Post the trusted v1 preparation completion comment after the authorization
comment, then close the preparation Issue as `completed`. GitHub timestamps
and comment IDs establish the order, including records posted in the same
second. A previously completed preparation record cannot acquire automatic
publication authority retroactively. A read-only GitHub GraphQL query verifies
that each trusted record's comment has no edit timestamp and still matches the
REST Issue evidence, including for changes within the creation second.

To revoke automatic authority before publication, the trusted maintainer can
post a second marked comment with the exact candidate fields and
`"status": "REVOKED"`, keeping the original approval for audit. Missing
approvals, edited comments as indicated by GitHub, ambiguous records and
revocation all block automatic mutation when rechecked. If an immutable artifact
already exists, inspect the run and artifacts under the production runbook.
An independent manual publication decision requires separate explicit
authority and follows the existing manual checks.

Two native events wake the read-only resolver on the trusted default-branch
snapshot. A successful SonarQube push run on exact current `main` can arrive
after the completed preparation, or a preparation closure can arrive after green
CI. The resolver matches the triggering preparation Issue or CI attempt to
current GitHub records and resolves the candidate from its tracked changelog.
The event alone confers no authority. The built-in `GITHUB_TOKEN` suppresses
Issue events from workflow-owned writes, so this procedure uses Issue records
and closure by the owner or the authorized connected account. If a wake-up is
unavailable, use the authorized manual action after all publication gates pass.
[GitHub workflow event rules](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow)

The resolver reads only. Both entry paths use the same serialized publisher
and deployment handoff. Auto Publish rechecks the exact scope, records, body,
latest CI and current main before tag creation and rechecks mutable evidence
before Release creation. A matching existing publication produces no second
handoff. Partial or inconsistent artifacts require operator review.

## 13. Fast Track candidate

Follow [Fast Track eligibility and authority](../../AGENTS.md#fast-track).
Fast Track has one approved Low-impact delivery Issue with release-facing
documentation to prepare. The owner approves the exact scope, next patch
version and subtitle, delivery mode and release-to-production handoff together.
Record that authority through the trusted account on the delivery Issue before
implementation. The exact Issue body is bound by digest. Record the eligibility
rationale and applicable review and checks in the human-readable Issue evidence.
An amendment that changes the Issue body requires re-evaluation before delivery.

1. Read the latest published Release and resolve its tag to a commit on
   `main`. Check the expected next patch tag and Release are absent. Review the
   range since that tag and the exact approved Issue delta.
   The unchanged base can carry reviewed engineering commits with no release-facing
   impact, including #301's workflow prerequisite during its separately authorized
   pilot. Exclude these from the single delivery Issue's changelog scope and from
   claimed acceptance. Stop if unrelated product work would ride the release.
2. Save the exact retrieved Issue body's UTF-8 bytes to a temporary file. From
   the repository root, send those bytes to the command's standard input. Post its marked Markdown
   through the authorized connected account on the open delivery Issue and retain
   its numeric comment ID.

   ```sh
   python3 scripts/release_publication.py fast-track-approval VERSION "RELEASE NAME" DELIVERY_ISSUE < ISSUE_BODY_FILE
   ```

3. Perform independent implementation, focused validation and coordinator review.
   Stage exact paths and commit the reviewed implementation and relevant governing
   documentation locally on the verified remote main SHA. Invoke the Release
   Preparer for the exact release and create or reuse one open preparation Issue
   using section 7's title and labels. Leave the delivery Issue open. Prepare a
   second local commit containing only the provisional bilingual `CHANGELOG.md`
   entry for this one Issue. Preserve historical entries. In both validation
   sections describe the completed focused checks and cite the delivery Issue
   as the durable source of exact candidate full CI evidence. Leave CI outcome
   and test counts to the later reconciliation. After candidate approval, no
   changelog follow-up is necessary to add results or publication status.
4. Validate the candidate and emit its provisional comment. Post it on the open
   preparation Issue through the trusted account, verify the read-back and save
   its numeric comment ID. Recheck both Issues, the approval, absence of the
   planned artifacts and the remote base. A conflicting or revoked approval,
   missing evidence or moved base blocks promotion.

   ```text
   python3 scripts/release_publication.py fast-track-candidate VERSION "RELEASE NAME" DELIVERY_ISSUE APPROVAL_COMMENT BASE_SHA IMPLEMENTATION_SHA PREPARED_SHA
   ```

5. Promote the reviewed preparation SHA to `main` once from the verified base,
   advancing both commits together. Use a non-forced branch update with the
   expected base SHA where supported. Verify the SHA after the write. Never
   promote the implementation commit on its own. If an update is interrupted or
   the acknowledgment is uncertain, read remote main, candidate and CI history
   before any action. Continue on the same candidate if it already landed.
6. Wait for the latest SonarQube `push` run on exact current `main` and the
   candidate SHA. Check complete regression, Quality Gate and applicable build
   evidence. Keep both Issues open while CI is absent, pending or failed. Re-read
   approval, candidate comments, artifacts and current main before finalization.
   Prepare a UTF-8 JSON object with `candidate_markdown` set to the exact candidate
   comment and `evidence` set to an object containing `main_sha` and a `workflow_runs`
   array of raw SonarQube run objects. Discover push run IDs for the exact SHA with the
   connector, then fetch each SonarQube run from
   `https://api.github.com/repos/maxsail-project/tackbar/actions/runs/RUN_ID`.
   The normalized connector rows omit branch, event, SHA and attempt, which the
   verifier requires. Include each matching run's latest attempt as returned by
   GitHub. Send the JSON object to the command's standard input. The command prints
   two complete marked Markdown comments encoded as JSON values.

   ```sh
   python3 scripts/release_publication.py fast-track-records CANDIDATE_COMMENT PREPARATION_ISSUE < FAST_TRACK_INPUT_JSON
   ```

7. Record the reviewed commits, focused checks, exact CI run and acceptance
   evidence on the delivery Issue and close it as `completed`. Post the
   `authorization_comment` value on that delivery Issue, then the
   `completion_comment` value on the preparation Issue, then close preparation
   as `completed` through the trusted connected account. The completion record
   extends v1 as schema v2 with `candidate_comment`, `ci_run_id` and
   `ci_run_attempt`. The usual Auto Publish record remains schema v1 and
   binds the exact single-Issue scope and candidate. The coordinator uses the
   existing approval for these steps. The commands only read local data and
   generate records. The coordinator uses the normal GitHub connection for Issue
   and ref operations and requires no workflow dispatch or new API token.
8. Check the publication run triggered by preparation closure and the resulting
   deployment. The publisher independently fetches current GitHub evidence,
   verifies original approval, candidate, commit chain, latest published
   ancestor, exact CI and completion for both automatic and manual entry. A
   second trusted approval marker with status `REVOKED`, an edited original,
   mismatched scope, or missing evidence blocks both. Use the same manual
   Publish Release entry point only when the automatic wake-up is unavailable
   and all finalized Fast Track gates pass. Follow the production runbook for
   partial immutable operations and deployment-only recovery.

For an interrupted finalization, re-read the existing comments and states and
resume at the first missing operation only if all current evidence still
matches. Do not duplicate or edit a marked record. An interruption following
the authorized promotion does not require another push. A failed candidate on
`main` can receive one reviewed focused correction under the same authorization.
Keep the first provisional comment and its failed CI as evidence. Advance from
the failed prepared SHA with the correction commit and a separate preparation
commit that preserves or replaces only the provisional entry. The preparation
commit may be empty when its exact bytes still apply. Post a second provisional
comment for the new SHA before the recovery promotion, then require green full
CI on that new SHA. Stop for another failure, a conflicting record or a change
of scope. Never revert history or silently authorize a different candidate.
