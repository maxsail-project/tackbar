# TackBar AI Agent Instructions

TackBar is an early-stage open-source proof of concept for collaborative post-sailing
debriefing. This file is the mandatory entry point for AI coding agents. Keep changes
small, explicit and reviewable.

## Instruction hierarchy and reading route

Interpret repository instructions in this order:

1. `AGENTS.md` — agent operating rules and safeguards.
2. `docs/ai-development-guidelines.md` — stable engineering principles.
3. Relevant authoritative functional specifications under `docs/current/`, selected
   through `docs/current/index.md`.
4. The explicit, approved Issue or task delta.
5. Implementation and tests — evidence of actual behavior.

Read only the current domains affected by the task, including any cross-domain contract it
changes. Inspect code and focused tests before editing. Read specialist guidance when
relevant: `docs/admin-ux-ui-guidelines.md` for Admin interaction, and
`docs/production-runbook.md` for deployment, rollback or server operations. Preserve their
procedural roles; a specialist guide does not silently override a current functional
contract.

Versioned requirements and decisions remain preserved provenance. Read them for a specific
historical question, supersession, rationale or discrepancy, not as mandatory input to
ordinary feature work. A historical deferred idea or open Issue does not become current
scope by appearing in a source file. If instructions or material product interpretations
conflict, stop before implementation and report the conflict.

For Issue analysis or contributor onboarding, [the collaboration playbook](docs/playbook.md)
explains the shared method and [the Issue-start workflow](docs/workflows/change-issue.md)
gives the starting procedure. Consult them when relevant; they do not change this
instruction hierarchy or grant authority.

## Implementation start

Whenever implementation is requested, in ordinary or continuous mode, do this **before
modifying the first file**:

1. Before writing the handoff, confirm that the Issue or increment is
   `Ready for implementation` with no open decisions; otherwise stop and report. The
   person's request remains the authorization; `Ready` describes preparation only.
2. Write the handoff with
   [the implementation handoff template](docs/workflows/implementation-handoff.md).
   State the branch choice and its reason under the branch strategy in
   [Git, release and production safety](#git-release-and-production-safety). Before
   delegating, show the handoff in the session output, or save it where the person can
   read it, so that it can be reviewed.
3. Record the mechanism, model and effort, and the reason for the choice, chosen under the
   model selection rule in
   [Issue-scoped continuous delivery mode](#issue-scoped-continuous-delivery-mode)
   (*Independence, model and effort*), which applies in both modes.
4. Delegate to an independent implementation agent when the tool supports it. The prompt
   sent to that agent is the same structured handoff shown to the person, with every
   template field filled; do not compress or paraphrase it. If not delegating, state why
   and leave review to an independent context. Continuous mode still requires a separate
   implementation agent.

A session that receives a prepared handoff is the implementation session and does not
delegate again. When a person opens that session, the prompt is the handoff, the person
selects model and effort, and the session reports what it ran, or that it could not verify
it; a recommended model is guidance for the person. A bare request such as "Implement
Issue #N" is not a prepared handoff.

The final report uses the [Report block](docs/workflows/implementation-handoff.md#report)
of the template with every field filled, and restates the branch used and the suggested
commit subject (`type(scope): description`, with `Ref: #N`).

## Product and engineering boundaries

- Preserve the validated PoC: track sharing and ingestion, Sailor and optional Boat
  context, Activity and Session collaboration, mobile Viewer, at most two analytically
  compared Activities, a shared GPS/UTC Analysis Window, replay and bounded visual
  analytics. The affected current specifications own detailed guarantees.
  The selected Start's bounded Fleet table is an explicit exception for SOG Gun, ΔSOG 15s,
  Cross, Dist and Line readings across visible Activities (#250, #284.3). During explicit
  Start context, optional Analysis Window Fleet SOG curves form another bounded presentation
  exception (#284.6).
  The paused Fleet Analysis panel is a further bounded exception for accumulated
  wind-axis progress, delta, distance and average speed across visible Activities (#307.2).
- An Activity is one possibly partial received track, requires a Sailor, and may reference
  a Boat. A Sailor may have multiple Activities in one Session. Do not automatically merge
  or split Activities, infer Boat identity from source metadata, or invent domain
  semantics.
- Consent gates sharing, not technical ingestion or Session matching. Shared Session
  responses must enforce current `ACTIVE`-only Activity visibility in the backend.
  Purpose-specific bearer capabilities are not interchangeable with internal IDs or one
  another; personal access does not bypass shared Session authorization. Do not rely on
  frontend hiding for privacy.
- Preserve Session matching, lifetime, retention, consent, capability, ingestion,
  persistence, API and Viewer contracts unless an explicitly approved Issue changes them.
  Do not promote pending work or code-only behavior into a product guarantee. Maneuver
  events remain neutral, not automatic tack/gybe labels.
- Keep providers as replaceable adapters. Separate acquisition, parsing, normalization,
  persistence, domain services, APIs and frontend. The frontend consumes backend APIs,
  never backend JSON or track files directly. Do not invent sensor values or derive HDG
  from COG.
- COG and HDG are circular: respect the 0°/360° boundary in differences, grouping, means
  and dominant directions. Never use an arithmetic heading mean. Add focused regression
  coverage when angular behavior changes.
- Keep the Python/FastAPI backend and the existing React/TypeScript/Vite/React
  Router/MapLibre/native-SVG frontend direction. Prefer native `fetch`, local state,
  responsive CSS and replaceable open-source or zero-cost services. Do not add paid
  services, databases, queues, authentication platforms, distributed infrastructure or new
  frameworks without an explicit requirement.
- Reuse validated sailing knowledge from MaxSail when useful, but not its Streamlit
  architecture or advanced Analytics by default. Do not modify MaxSail Analytics unless
  requested.

## Issues, scope and decisions

Open Issues are pending work, not governing product decisions. GitHub Project ordering is
presentation, not scope or priority. An Issue Form does not approve implementation. An
Issue closed as `completed` represents accepted delivered work; release preparation
verifies candidate inclusion without a second functional approval.

A promoted Issue defines only its explicit, approved delta over the documented and
delivered baseline. It may intentionally change an earlier contract when that change is
clear. Unchanged contracts remain in force; promotion does not pull in adjacent backlog.
Every promoted Issue must classify documentation impact. Before implementation, reconcile
the Issue, affected current specifications, code and tests. If domain, privacy, consent,
persistence, capability, ingestion, frontend behavior or the intended override is
materially ambiguous, stop and seek a product decision. Do not choose semantics because
they are simpler, invent missing rules or expand scope to hide ambiguity.

Create, prioritize, assign, close or otherwise change Issues only when explicitly
authorized. Authorized reconciliation normally belongs to a final increment review or an
expressly requested documentation/release check. Keep pending work open, preserve
completed-work traceability, and do not infer deployment from implementation. A material
change outside task scope requires explicit approval before making it.

## Testing and reporting

Use real sailing files as fixtures where practical. Add or update focused regression tests
for changed domain behavior, including parsing, normalization, persistence, deduplication,
matching, consent visibility, capabilities, expiration, time filtering, angles, replay and
APIs. Run relevant backend tests for backend changes. For frontend changes, run relevant
type check, tests when present and production build. Use risk-proportionate checks for
documentation-only or visual-only work. Report failures clearly.

At handoff, report with the
[Report block of the implementation handoff template](docs/workflows/implementation-handoff.md#report).

## Documentation policy

Documentation edits require explicit task or Issue authority. Do not change `README.md`,
`ROADMAP.md`, `CHANGELOG.md`, release notes, version numbers or other documentation merely
because implementation occurred. `docs/current/` is the authoritative home for current
functional product behavior; versioned requirements and decisions preserve historical
scope and rationale. `ROADMAP.md` gives direction, open Issues hold pending work,
code/tests show implementation and `CHANGELOG.md` records delivered releases.

When a GitHub Issue explicitly debates and approves changing a functional contract or
documented product behavior, its Codex implementation increment **MUST update together**
the necessary product code, directly relevant regression tests and the affected
authoritative `docs/current/` specification. Limit the documentation edit to the approved
Issue. Preserve unrelated specifications, historical requirements/decisions and published
changelogs. Purely visual or internal work without changed documented behavior does not
automatically require a specification edit. Create or update a durable ADR only when its
rationale is justified and the edit is authorized. This rule applies prospectively from
this cutover; do not reopen earlier completed Issues solely to satisfy it retroactively.

The informational solution overview at `docs/current/solution-overview.md` must be kept consistent with the authoritative current specifications.

When an explicitly approved Issue changes the functional modules, major flows, or relationships represented in the diagram, update the overview in the same authorized implementation increment.

The overview is non-normative and must not introduce or override product contracts. Changes that do not materially affect the diagram do not require an overview update.

## Git, release and production safety

Normal development staging, commits, merges and pushes are human-controlled unless
expressly authorized, including through the Issue-scoped continuous delivery mode below. On ordinary tasks, coding agents must not stage, commit, push, tag
or release. Never stage broadly with `git add .`, `git add -A` or equivalent; use exact
intended paths when staging is authorized.

For authorized commits, use an English Conventional Commit subject in the form
`type(scope): description`, with `Ref: #N` (or `Refs:` for genuinely linked Issues).

Choose a branch strategy for each increment: simple increments may use `main` when
appropriate; complex or multi-increment work and High-impact work use a dedicated
`feature/…` or `fix/…` branch. Continuous mode also follows its branch, pull request
and CI safeguards below. Branch choice does not grant Git authority.

An explicitly invoked Release Preparer for one concrete, already-decided release has only
the narrow preparation authority in `agents/release-preparer.md` and
`docs/workflows/release-preparation-workflow.md`, including their evidence-based
release-relevant documentation review, exact-path preparation commit and push. That
invocation does not need separate per-file approval. It cannot implement product code,
choose release identity, publish, deploy or approve itself. An explicitly invoked Release
Publisher coordinates the **Publish Release** workflow on `main` for that prepared
version, following `agents/release-publisher.md`. A maintainer can authorize the same
workflow directly from GitHub Actions. Publication authority includes its standard
handoff to **Deploy Production** after verified publication. Any manual deployment or
retry requires the applicable separate authorization.

For one explicitly approved delivery Issue and exact prepared candidate, the product
owner can authorize [Auto Publish](docs/workflows/release-preparation-workflow.md#auto-publish-authorization).
The owner may record the authorization directly, or explicitly authorize it in the
coordinating session and have that coordinator record it using the trusted maintainer
account. The coordinator must verify the exact prepared SHA, release identity and
complete reviewed Issue scope before recording it. Account attribution identifies
the trusted account and may represent its authorized coordinator. Preparation or
general continuous-mode permission alone does not grant Auto Publish authority.
The manual publication entry point remains available.

The immutable tag and GitHub Release establish publication. Successful execution of the
production deployment workflow establishes its technical deployment path, not every manual
functional confirmation. Keep static documentation free of mutable deployment status;
GitHub Actions must not commit or push documentation. Later production confirmations are
operations, not release gates; defects follow the normal Bug Issue and hot-fix/release
path. Do not add a Release Finalizer, mandatory post-release Issue or documentation gate.
Preserve published history and use durable release facts, not transient “deployment
pending” language. v0.7.x tags use semantic version only; the established Californian
release name remains in force, and no v0.8 family name has been decided.

## Issue-scoped continuous delivery mode

Continuous delivery mode is opt-in. It applies only to one Issue for which the product
owner has recorded an explicit continuous-mode authorization as a comment on that Issue,
posted from the product owner's own account or confirmed by the product owner in the
coordinating session. An assistant-recorded comment on the product owner's behalf is
insufficient by itself. There is no standing or type-wide authorization; without that
authorization, every other rule in this file applies unchanged.

**Eligibility.** Only Issues in `Ready for implementation` with closed decisions and an
impact of Low or Medium. High-impact Issues follow the ordinary flow. The impact is the one
fixed in the implementation prompt header.

**Chain.** Under the authorization, the AI assistant may: prepare the implementation
prompt; have a separate implementation agent implement it; review the diff against the
Issue; stage exact paths, commit and push; verify CI on the exact pushed SHA; post a
reconciliation comment; and continue as follows:

- **Low:** close the Issue as `completed` on automated evidence (the authorization
  pre-accepts the increment), then act as Release Preparer and Release Publisher for the
  next patch release.
- **Medium:** pause for the product owner's manual test. Focused corrections within the
  approved scope may follow product-owner findings, each with its own commit and CI
  verification. Resume only after the product owner records **PASS** or explicitly
  accepts the risk on the Issue; then close as `completed`, prepare and publish.

The release steps apply only when the Issue's release-facing documentation impact is
`Review during Release Preparation`. With `No impact` (for example governance, CI or
internal documentation changes), the chain ends at closure as `completed` and the work
enters the next release that has user-facing changes. The authorization may state a
different outcome for a specific Issue.

**Independence, model and effort.** The implementation agent has its own context and does
not review or accept its own work. The model recommended in the Issue or prompt header
(`Recommended development model/tool`) is a reference, not a binding requirement. When an
increment starts, the coordinating assistant checks current `main`, confirms the pending
scope, chooses an available model and tool with proportionate effort, and records the
choice before delegating. Prefer the lightest model and effort that fit the increment.
Issues that are Ready, Low impact, with closed decisions and a precise delta normally need
a light or medium model at medium effort; escalate for High impact, ambiguous scope or
cross-cutting changes. Record the reason for any escalation. If scope and impact are still
valid, it starts without asking for confirmation. If scope, impact, acceptance criteria or
the human checkpoint change materially, it stops and presents a proposal for approval. A
model fixed by an existing authorization stays binding until the product owner approves a
change. Launch the implementation agent with the chosen model and reasoning effort set
explicitly. The reconciliation records the model and effort actually used, or states that
they could not be set or verified. In continuous mode, if they cannot be set, stop and
report rather than using defaults. In ordinary mode, a model or effort that cannot be set
or verified is reported as *not verifiable* and does not block delegation.

**Stop conditions.** Stop and report on a CI failure, failing focused tests, a diff outside
the approved scope, an unresolved product question, a Medium finding that needs new scope
or a product decision, or a remote `main` that has moved incompatibly. For automated
failures, one focused micro-fix per automated failure (each distinct failing CI run or
failing focused-test result) is allowed within the approved scope; stop if the micro-fix
does not resolve that failure. Never retry in a loop on the same failure.

**Branches.** Apply the branch strategy in Git, release and production safety above.
For work on a dedicated branch, use push CI during the increments. Once all increments
on that branch are validated, open a new pull request only to merge the validated work;
never reopen a closed one. Merge through the pull request only after its run, including
the quality gate, has passed, then verify the run on `main`. The merged branch is
deleted automatically.

**Release identity.** By default one continuous-mode Issue produces one patch release:
the latest published `v0.<family>.<patch>` tag plus one patch. The current family is
the family of the latest published tag. The
release subtitle is decided at Issue level and recorded in the Issue; without it, pause
before release preparation. Stop if the derived tag already exists, if the latest tag is
not in the history of `main`, or if the range contains no newly completed Issue. Grouping
several Issues into one release is decided by the product owner case by case. Opening a
new family (`v0.<n+1>.0`) is never derived: it is an explicit release through the
ordinary flow, with the family name and subtitle chosen by the product owner, and its
preparation updates the family naming statement in this file. Later patches of that
family may then use the default chain.

**Publication.** When explicit [Auto Publish authorization](docs/workflows/release-preparation-workflow.md#auto-publish-authorization)
is recorded for the exact prepared candidate, GitHub coordinates publication.
Otherwise, when the recorded continuous-mode authorization covers publication, the
Publisher dispatches **Publish Release** on `main` with the exact prepared version if
its session can do so. The product owner can dispatch the same workflow from GitHub
Actions when the session lacks that capability.
Release preparation and publication keep their separate procedures, checks and authorities
in `agents/release-preparer.md`, `agents/release-publisher.md` and
`docs/workflows/release-preparation-workflow.md`. The publication workflow owns tag and
Release creation and the approved deployment handoff for that one tag.

### Fast Track

Fast Track is an opt-in delivery mode for one explicitly approved **Low**-impact
product Issue. The scope must be localized, have objectively automatable acceptance
and controlled regression risk, preserve compatible contracts, and need no manual
acceptance. Examples include isolated presentation and wording, filters or sorting,
indicators derived from existing data, bounded interactions, and small rule corrections
or functional extensions. Assess central analytical changes individually. Exclude
security, authorization, consent, persistence, migrations, architecture, infrastructure,
CI/CD, deployment and materially cross-cutting changes. Labels, urgency and code size
confer no eligibility. Medium and High stay on their applicable paths.

The owner confirms eligibility, exact Issue scope, release identity/subtitle and
publication with standard deployment handoff once, through the trusted account or
explicitly in the coordinating session. The trusted coordinator records the approval
as directed by the [Fast Track procedure](docs/workflows/release-preparation-workflow.md#13-fast-track-candidate).
This grants Issue-scoped authority for that documented chain. Implementation and
review are independent. The coordinator stages exact paths, creates separate
implementation and provisional preparation commits, and advances `main` once from
the inspected base with both commits. Full SonarQube CI on the exact combined
candidate is mandatory before accepting either Issue or releasing. The trusted
coordinator reconciles completion and hands off through Auto Publish after the
verified CI run. A second human approval is unnecessary on the successful path.

Only the scoped candidate may be promoted directly. Stop for unexpected `main`
movement, unclear delivery scope or evidence, conflicting or revoked authorization,
any required manual acceptance, or existing release artifacts. Apply the existing
focused micro-fix rule and the Fast Track recovery procedure. Never create an
immutable artifact, mark incomplete work accepted or force-push to recover.
