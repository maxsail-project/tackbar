# TackBar production runbook

Operational source of truth for the current simple single-VPS TackBar PoC.

## Production layout

- URL: `https://app.tackbar.eu`
- Checkout: `/opt/tackbar` at an immutable release tag (detached HEAD)
- Backend: `/opt/tackbar/backend`, service `tackbar.service`
- Virtualenv: `/opt/tackbar/.venv`
- Backend endpoint: `127.0.0.1:8000`
- Environment: `/etc/tackbar/tackbar.env`
- Persistent data: `/var/lib/tackbar/data`
- Frontend build: `/opt/tackbar/frontend/dist`
- Frontend served by Caddy: `/var/www/tackbar`

Caddy routes `/api/*` to the backend and serves the SPA from `/var/www/tackbar`. The `app.tackbar.eu` site block enables response compression (`encode zstd gzip`) for both API and SPA responses; verified on 2026-11-25 (#235).

The current production mailbox provider is OVHcloud Zimbra. Track sharing uses `share@tackbar.eu` and the backend connects over IMAP/TLS to `imap.mail.ovh.net:993`.

Mailbox credentials and persistent application data remain outside normal repository content. Never place secrets in Git or this file.

Runtime mailbox acquisition is OVH-only. Gmail acquisition and OAuth/token
maintenance are not supported by the current release.

## Mailbox runtime configuration

The production environment file is `/etc/tackbar/tackbar.env`.

Current mailbox-related settings are:

```text
TACKBAR_MAILBOX_PROVIDER=ovh
TACKBAR_OVH_IMAP_HOST=imap.mail.ovh.net
TACKBAR_OVH_IMAP_PORT=993
TACKBAR_OVH_IMAP_USERNAME=share@tackbar.eu
TACKBAR_OVH_IMAP_PASSWORD=<secret>
```

`TACKBAR_MAILBOX_PROVIDER` is retained as the provider-selection seam. Its
default and only supported value is `ovh`; any other value makes mailbox review
unavailable.

`TACKBAR_OVH_IMAP_PASSWORD` is an operational secret and MUST NOT be committed or pasted into documentation/logs.

After upgrading to the OVH-only release, an operator should review and remove
retired Gmail OAuth client/token material from production configuration and
private runtime locations. This is a deliberate secret-cleanup operation, not
an application data migration; the application does not delete those files.
Record any material needed for a separately approved rollback in the applicable
private backup/restore procedure before removal.

Automatic review through `tackbar-mailbox-review.timer` is the normal ingestion
trigger. Admin **Review mailbox now** remains available as the manual fallback.

Remote IMAP `Seen`/`Unread` flags are not TackBar processing state; TackBar ingestion history owns processing/idempotency state.

## Automatic mailbox review

The repository versions the production units under `deploy/systemd/`. Unit
installation and enablement are deliberate operator actions; the production
deployment script does not manage them.

The supplied service runs as the `tackbar` system user and group. Before first
installation, confirm that this is also the account with access to the deployed
backend, virtualenv and `TACKBAR_DATA_DIR`:

```bash
id tackbar
sudo -u tackbar test -x /opt/tackbar/.venv/bin/python
sudo -u tackbar test -r /opt/tackbar/backend/app/mailbox_review_once.py
sudo -u tackbar test -w /var/lib/tackbar/data
```

From the deployed release checkout, install the versioned units and reload
systemd:

```bash
cd /opt/tackbar
sudo install -o root -g root -m 0644 \
  deploy/systemd/tackbar-mailbox-review.service \
  /etc/systemd/system/tackbar-mailbox-review.service
sudo install -o root -g root -m 0644 \
  deploy/systemd/tackbar-mailbox-review.timer \
  /etc/systemd/system/tackbar-mailbox-review.timer
sudo systemctl daemon-reload
```

Enable and start the timer:

```bash
sudo systemctl enable --now tackbar-mailbox-review.timer
```

The first review occurs approximately two minutes after the timer starts. Each
later activation occurs approximately two minutes after the previous oneshot
service execution finishes. A failed review exits non-zero and the timer makes
the next normal activation the retry; there is no immediate retry loop.

Inspect timer and service state without exposing the environment file:

```bash
sudo systemctl status tackbar-mailbox-review.timer --no-pager
sudo systemctl list-timers tackbar-mailbox-review.timer --all --no-pager
sudo systemctl status tackbar-mailbox-review.service --no-pager
```

The oneshot service is normally inactive after a successful run. A failed run
may remain visible as failed until the next activation. Inspect its journal:

```bash
sudo journalctl -u tackbar-mailbox-review.service -n 100 --no-pager
sudo journalctl -u tackbar-mailbox-review.service --since "1 hour ago"
```

Mailbox-review application logs deliberately exclude message content and
private identities. Repeated identical cycle failures are suppressed across
oneshot executions using the observability-only
`mailbox_review_observability.json` file under `TACKBAR_DATA_DIR`. Missing,
malformed or unreadable observability state does not block mailbox review.

To stop automatic polling for rollback while retaining Admin review as the
fallback:

```bash
sudo systemctl disable --now tackbar-mailbox-review.timer
sudo systemctl stop tackbar-mailbox-review.service
sudo systemctl reset-failed tackbar-mailbox-review.service
```

After installing a release that changes either versioned unit, repeat the two
`install` commands and `daemon-reload`, then restart the timer explicitly.

## v0.6.4 outbound SMTP runtime configuration

The v0.6.4 welcome email uses an independent authenticated OVH SMTP
configuration. Add these values to `/etc/tackbar/tackbar.env` for the release
environment:

```text
TACKBAR_OVH_SMTP_HOST=smtp.mail.ovh.net
TACKBAR_OVH_SMTP_PORT=465
TACKBAR_OVH_SMTP_USERNAME=share@tackbar.eu
TACKBAR_OVH_SMTP_PASSWORD=<secret>
TACKBAR_OVH_SMTP_FROM=share@tackbar.eu
TACKBAR_PUBLIC_BASE_URL=https://app.tackbar.eu
```

Keep `TACKBAR_OVH_SMTP_PASSWORD` outside Git and out of logs. SMTP settings are
independent from the IMAP settings above; do not replace or reuse the IMAP
variable names in the application environment. Restart `tackbar.service` after
changing the environment and verify the local health endpoint before performing
the pending welcome-email validation.

IMAP remains the inbound track-acquisition contract. SMTP is the separate
outbound welcome-email delivery contract; adding SMTP does not remove or replace
IMAP. The two credentials must remain separately configured even if their
operational password values happen to be equal. SMTP uses authenticated
SSL/TLS on port 465, and Personal TackBar links use the configured public origin
`https://app.tackbar.eu` through `TACKBAR_PUBLIC_BASE_URL`.

`TACKBAR_OVH_IMAP_PASSWORD` and `TACKBAR_OVH_SMTP_PASSWORD` are operational
secrets. Never paste either password into documentation, logs or screenshots;
only the `<secret>` placeholder belongs in repository documentation. This
section documents the required configuration but does not claim that production
has already been updated. Follow [`docs/v0.6.4-manual-validation.md`](v0.6.4-manual-validation.md)
for the separate post-deployment validation.

## Normal production deployment

For a prepared candidate with an explicit
[Auto Publish authorization](workflows/release-preparation-workflow.md#auto-publish-authorization),
the completed preparation and latest successful exact-SHA push CI can start
**Publish Release** on `main`. For an explicitly authorized manual
publication, open **GitHub → Actions → Publish Release → Run workflow**,
select `main`, and enter the exact version. The Publisher may coordinate that
same workflow. It uses the built-in repository token to create and verify the
tag and Release, then explicitly dispatches
**Deploy Production** with the published tag. Releases created with this token
do not start deployment via the release event. Releases published externally
retain the existing non-draft, non-prerelease release-event trigger.

The supported normal deployment path is:

```text
published GitHub Release
→ Deploy Production workflow
→ validate the existing non-draft, non-prerelease GitHub Release tag
→ resolve the tag commit and require successful exact-SHA push-to-main CI
→ deploy that exact immutable release tag
→ prepare backend/frontend dependencies only when required
→ build with VITE_APP_VERSION=<release tag>
→ publish the frontend
→ restart the backend
→ run the backend health check
```

The exact release tag is authoritative. The workflow resolves it from the
release event or the `release_tag` dispatch input, validates it through GitHub,
and passes only that tag to
`scripts/deploy-production.sh`. The script fetches tags, resolves the target
commit, refuses a dirty production worktree, checks out the tag in detached
HEAD state and verifies the checked-out commit.

Dependency preparation is conditional. Backend requirements are installed only
when `backend/requirements.txt` changed between the deployed and target commits.
Frontend `npm ci` runs only when the frontend manifests changed or the existing
dependency tree fails validation. Every deployment builds the frontend with:

```bash
VITE_APP_VERSION="<TARGET_TAG>" npm run build
```

The script then publishes `/opt/tackbar/frontend/dist/` to
`/var/www/tackbar/`, restarts `tackbar.service` and requires the local health
endpoint to succeed. Expected response:
`{"status":"ok","service":"tackbar"}`.

Production deployments are serialized by the `production-deployment`
concurrency group and are not cancelled in progress.

Before configuring SSH, both release-triggered and manually dispatched runs
resolve the validated tag to its commit SHA and check the latest `push` run on
`main` for every required workflow. Currently the gate requires SonarQube
(`sonarqube.yml`); the three manual-only Validate workflows are excluded.
Only `completed`/`success` for that exact SHA passes. Missing, pending, failed,
cancelled, skipped or unreadable evidence blocks deployment before server
access. CI on another SHA, branch or event cannot satisfy the gate.

The **Publish Release** summary distinguishes verified publication from the
deployment dispatch result and links the deployment run when GitHub returns it.
A successful **Deploy Production** run is the authoritative evidence that the
exact published release completed the standard application deployment path and
its workflow-owned technical health checks. It does not establish that any
release-specific manual functional production validation also occurred.

## Manual retry and operator fallback

When Auto Publish takes no action or its event is missing, inspect both the
preparation and exact-SHA SonarQube evidence and the **Publish Release**
summary, if present. An explicitly authorized manual publication uses the same
workflow with the exact prepared version, after verifying the tag and
Release are absent. An existing tag or Release requires the recovery path
below.

Fast Track manual publication also verifies its original approval, provisional
candidate and exact successful CI attempt. Recover an interrupted or failed
candidate through the [Fast Track procedure](workflows/release-preparation-workflow.md#13-fast-track-candidate)
before attempting publication.

If publication is verified and the dispatch fails, is uncertain or does not
run, inspect **Deploy Production** history for the exact tag. Recover deployment
only, with separate authorization, once the operator verifies that a run is
neither in progress nor already successful for that handoff. Dispatch **Deploy
Production** on `main` with `release_tag=<existing GitHub Release tag>` for an
authorized retry or redeployment. The workflow applies the same release
validation and exact-tag deployment path. Never rerun **Publish Release** or
its failed handoff job to retry a deployment. Use the deployment workflow
before direct server intervention.

If **Publish Release** could not verify an attempted tag or Release mutation,
inspect both artifacts and its run summary. Keep existing artifacts unchanged
and escalate partial publication to the owner for the smallest safe recovery.

If the CI gate blocks a published release, inspect the reported SHA and run
URL. Wait for a pending run, or investigate and rerun a failed original
push-to-main run for that same SHA; then dispatch **Deploy Production** with
the existing release tag. A new manual CI dispatch does not satisfy the gate.
If no matching push run exists or a code correction is needed, stop and use
the normal correction/release process. Never move the published tag, recreate
the Release or bypass the gate. When adding a push-to-main workflow, update
the explicit required-workflow lists in **Deploy Production** and
`scripts/release_publication.py` together.

If the workflow cannot be used and recovery requires direct operator access,
first verify that `<TARGET_TAG>` is an existing published, non-draft,
non-prerelease GitHub Release and verify the same successful exact-SHA
push-to-main CI evidence required by the workflow. Direct access is not a
workaround for a failed CI gate. From the clean production checkout, run the
versioned deployment script rather than reproducing its steps selectively:

```bash
cd /opt/tackbar
git status
bash scripts/deploy-production.sh <TARGET_TAG>
```

This fallback must preserve the same exact-tag, conditional-dependency,
`VITE_APP_VERSION`, frontend publication, backend restart and health-check
semantics. If a direct frontend build is exceptionally required during
recovery, it must use the exact target tag:

```bash
cd /opt/tackbar/frontend
VITE_APP_VERSION="<TARGET_TAG>" npm run build
sudo rsync -a --delete /opt/tackbar/frontend/dist/ /var/www/tackbar/
```

`npm run build` creates `/opt/tackbar/frontend/dist`; it does not publish the
files Caddy serves from `/var/www/tackbar`.

## Post-deployment production confirmations

The normal release lifecycle closes when **Deploy Production** succeeds for the
exact published release and its technical health checks pass. Any later
production confirmations are operational checks outside that lifecycle. They
do not create a release gate or state, Finalizer, post-release Issue,
repository documentation commit, or change to the published GitHub Release or
`CHANGELOG.md` entry.

If a production confirmation reveals a defect, create a Bug Issue and handle
the correction through the normal hot-fix or release process:

```text
production confirmation
→ Bug Issue
→ fix
→ hot-fix / normal release flow
```

Automated production smoke tests using controlled DEMO data or identities are
future work. They are not part of the current deployment contract.

## Mailbox smoke test

This is a release-specific operational confirmation outside the normal release
lifecycle.

After a release that changes mailbox acquisition, supported formats or configuration:

1. confirm the service environment uses the intended provider without exposing secrets;
2. send or retain one supported Vakaros `.csv`, `.csv.gz`, `.vkx`, `.vkx.gz`, `.vkx.zip` or plain `.gpx` attachment in the operational mailbox from the intended Sailor email identity;
3. wait for the automatic timer activation, or open
   `https://app.tackbar.eu/admin` and use **Review mailbox now** as the manual
   fallback;
4. inspect the mailbox-review service status and journal;
5. confirm the Ingestion, Sailor, Activity and Session result;
6. confirm the Session Viewer remains usable;
7. repeat mailbox review and verify the same provider message is not duplicated.

For v0.6.1, the production path was validated as:

```text
real email
→ share@tackbar.eu
→ OVHcloud Zimbra / IMAPS
→ OVH adapter
→ InboundEmail
→ existing ingestion
→ Sailor → Activity → Session
→ existing Viewer
```

See `docs/v0.6.1-manual-validation.md`.

## Manual track upload and ingestion ownership

Email remains the normal Sailor sharing channel. Protected Admin → Ingestions
→ **Upload track** is the exceptional operator/testing path. Select an existing
`ACTIVE` Sailor and one supported file up to 16 MiB. The Sailor's existing
default Boat applies; manual uploads and their Reprocess send no automatic
consent, welcome or Session-result email. No new service or queue platform is
required: the backend lifespan owns the immediate worker.

HTTP `202` confirms durable acceptance, not completion. Navigation or browser
closure does not cancel accepted processing. Inspect the persisted Ingestion
for Pending/Processing/Processed/Failed, source `admin_upload`, original-file
availability, controlled errors and Activity/Session relations. If acceptance
was uncertain after a network error, inspect history before resubmitting.
Identical received bytes for the same Sailor can reuse an Activity, while each
accepted upload retains its separate Ingestion.

Cooperating ingestion writers (backend upload/reprocess and mailbox processing)
must use the same resolved `TACKBAR_DATA_DIR` with writable private storage.
The `.ingestion.lock` and `.manual-workers/*.lock` files carry OS-owned
exclusion/leases; do not delete or replace them to clear a busy operation.
File presence alone does not mean a process still owns its lock. This does not
provide atomic rollback across metadata collections or protect unrelated
persistence services.

After backend/worker interruption, startup or Admin inspection reconciles
unowned pending/processing work as failed/interrupted, retaining the original.
Inspection can defer reconciliation while another writer holds the lock; live
queued/running work is preserved. There is no automatic retry. Inspect the
failure and use explicit **Reprocess** when appropriate, preserving the original
Sailor/source and the existing consent rules.

After a separately authorized deployment that introduces plain GPX, the
operator's first real OVH GPX receipt check should cover Ingestion → Activity
→ Session → Viewer and repeat-review idempotency. Offline mail simulation and
successful Admin GPX upload do not establish real mailbox reception.
For Admin upload confirmation, inspect the durable result, created/reused
Activity, Session/Viewer and manual-email suppression; a known test upload can
also confirm duplicate reuse. These are operational confirmations outside the
release lifecycle, not additional publication/deployment gates.

After deploying the gap-summary change for existing Activities, run its one-off
derived-metadata backfill as the `tackbar` runtime owner. It reads stored
normalized tracks, without re-ingesting originals or changing samples. From the
deployed checkout, first inspect the data root and run the default dry run:

```bash
sudo -u tackbar test -r /var/lib/tackbar/data/activities.json
sudo -u tackbar test -w /var/lib/tackbar/data
cd /opt/tackbar/backend
sudo -u tackbar /opt/tackbar/.venv/bin/python -m app.track_gap_backfill \
  --data-dir /var/lib/tackbar/data
```

Review the reported Activities to update and unreadable-track count. Then run:

```bash
sudo -u tackbar /opt/tackbar/.venv/bin/python -m app.track_gap_backfill \
  --data-dir /var/lib/tackbar/data --apply
```

The write uses the ingestion lock. Rerun the dry run to confirm no further
updates. An unreadable normalized track remains without a derived summary and
needs separate investigation. This operational data-maintenance step is not a
release publication or deployment gate.

Maneuver artifacts use shared algorithm version 7. Version-6 artifacts become
stale and regenerate through established authorized analytics reads/generation;
deployment does not perform a bulk recalculation. Admin's read-only persisted
mode/currency inspection does not itself generate analytics; explicit Activity
recalculation remains available. No manual metadata migration or data reset is
required for these changes.

## Persistent-data reset

Persistent runtime data is normally preserved across upgrades.

The v0.6.1 cutover explicitly approved and used a one-time clean reset of the small pilot dataset. That release-specific decision does not define a general data-deletion product workflow and must not be treated as a routine upgrade step.

If a future explicitly approved reset is required, stop `tackbar.service` first and operate only on the reviewed contents of `TACKBAR_DATA_DIR`. Do not use broad deletion commands without inspecting the resolved data root and its contents.

Do not delete application source, `/etc/tackbar`, systemd configuration, Caddy configuration, TLS/domain configuration or unrelated server data as part of a runtime-data reset.

## Smoke test

This is an operational production confirmation outside the normal release
lifecycle, not an additional release gate.

Open `https://app.tackbar.eu/admin` and confirm Admin loads. Check the areas directly affected by the release and preserve the established Sailor/Activity/Session/consent/capability semantics unless the release explicitly changes them.

## What normally must not change

Unless explicitly required by the release, do not modify DNS, Caddy, the systemd service definition, Admin key, persistent runtime data, firewall rules or SSH configuration.

Mailbox credentials/configuration may change only when explicitly required by the release and must remain outside the repository.

## Rollback

Prefer a manual **Deploy Production** workflow dispatch with an existing
published `<PREVIOUS_TAG>`. If direct operator recovery is required, validate
that release tag and run `scripts/deploy-production.sh <PREVIOUS_TAG>` from the
clean production checkout. This preserves exact-tag checkout, release-version
injection, frontend publication, backend restart and the health check.

If the target release does not contain the automatic mailbox-review entry
point, disable and stop `tackbar-mailbox-review.timer` before switching the
checkout. Admin mailbox review remains the fallback where supported by that
release.

Application rollback and data rollback are separate concerns. Do not invent a persistent-data restore procedure; use a separately validated backup and restore procedure.

A rollback to a Gmail-based production release also requires restoring the corresponding Gmail runtime configuration/token state; checking out old code alone is not sufficient to restore mailbox acquisition.

## Operational cautions

- Run production from release tags, never a moving branch.
- Never move or republish a published tag.
- Require a clean tree before changing release.
- Keep secrets out of Git.
- Frontend build and publication are separate steps.
- Do not reinstall dependencies unless manifests changed, the installed
  frontend tree fails validation or release requirements justify it.
- Do not redesign deployment infrastructure during a routine upgrade.
- Treat mailbox provider configuration and application runtime data as separate from repository checkout state.

## Historical deployment and validation evidence

The current production deployment state is established by the successful
**Deploy Production** workflow history for the exact published release, not by
a mutable version statement in this runbook. Repository documentation does not
require a follow-up commit after deployment.

Recorded v0.7.12 technical deployment evidence: **v0.7.12 Californian — Signal
Analytics & Individual Analysis**, SHA
`92227bff34e132a214526db5fbf209b6dc3f7410`. Release-triggered workflow run
`38796545799` completed successfully and its deployment health check passed.
This is historical evidence, not a statement of the current production version
or a separate manual functional validation PASS for the v0.7.12 production
features.

Last separately recorded manual production-validation baseline: **v0.6.1 — OVH
Mailbox Ingestion — 2026-09-13**. That validation confirmed OVH IMAP acquisition
through `share@tackbar.eu`, the existing provider-independent ingestion path,
backend health after restart and the clean pilot-data cutover. See
`docs/v0.6.1-manual-validation.md`.
