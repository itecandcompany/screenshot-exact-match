# Nextdoor Plus — product architecture

## Purpose

Nextdoor Plus is the authenticated customer workspace for NEXTDOOR ADS. The existing public website remains the marketing and lead-generation site; Plus is where customers discover, evaluate, save and manage advertising opportunities.

Initial market: Tanzania, with an East Africa expansion path. Preserve the existing forest-green and lime-green brand direction.

## Repository strategy

Development lives on `feature/nextdoor-plus`. The `main` branch remains the production public site until the draft pull request is reviewed and approved. The Plus implementation is isolated in `/plus` and `src/lib/supabase`.

## Customer journeys

1. A visitor opens Nextdoor Plus from the public NEXTDOOR ADS navigation.
2. They create an account, sign in, or request a password reset.
3. The first authenticated visit creates a profile and Tanzania workspace.
4. The dashboard displays published, open opportunities with source attribution and verification dates.
5. A customer saves an opportunity, tracks its status, adds private notes and records follow-up dates.
6. Workspace members return to review their shortlist and activity history.

## Existing Supabase schema

The existing Supabase project is `nextdoor-ads` (`tptxzsynpiiewxmketob`). It contains six original core tables plus the opportunity intake table:

- `profiles`: authenticated user profile.
- `workspaces`: customer workspaces.
- `workspace_members`: membership and role records.
- `opportunities`: source-backed public listings.
- `saved_opportunities`: workspace shortlist.
- `opportunity_activity`: status changes, notes and follow-up events.
- `opportunity_submissions`: private member suggestions awaiting source review.

The first three baseline migration sources were reconstructed on 30 November 2026 from read-only live PostgreSQL catalog evidence and the existing fourth hardening migration. Their versions already appear in the existing Supabase migration ledger. These are schema-faithful reconstructions, not byte-for-byte copies of unavailable originals; the complete chain is now replayed in disposable PostgreSQL 17 CI. The new intake, invoker-hardening and index migrations are named to match the versions recorded in Supabase.

## Current implementation

- `/plus` route linked from desktop, mobile and footer navigation.
- Email/password sign-up and sign-in.
- Email-confirmation-aware sign-up response.
- Password reset request, recovery-token consumption and password update.
- Browser session persistence, expiry-aware access-token refresh before authenticated REST requests, per-account refresh de-duplication, and sign-out.
- First-login profile and Tanzania workspace provisioning; returning sign-ins no longer overwrite a saved display name with the email prefix.
- Self-service business profile settings for display name, business name and contact phone. Reads and updates are scoped to the signed-in user and protected by the existing `profiles` row-level security policies.
- Published/open opportunity feed with search, channel/region/type filters, deadline-aware views and source links. The default view excludes expired or invalid deadlines; members can switch to closing-soon (7 days), undated, expired or all listings. Date-only deadlines remain valid through 23:59 Africa/Dar_es_Salaam time. Expired/invalid listings cannot be saved. Every source URL is revalidated as an absolute HTTP(S) URL before rendering; credential-bearing and non-web protocols are never exposed as clickable links.
- Accessible inline opportunity detail disclosures expand the full description and show location, opportunity type, eligibility, deadline and verification timestamp. Date/time values are formatted in Africa/Dar_es_Salaam time.
- Shareable `/plus/opportunities/:opportunityId` detail pages load only after a valid authenticated session and retrieve only open, published records. The feed and saved shortlist link to the same detail page; source links are revalidated before rendering.
- The detail page uses TanStack Router's non-nested `plus_` file-route convention, so it renders independently instead of being incorrectly wrapped by the existing `/plus` leaf page.
- Save-to-workspace prefers a SECURITY INVOKER RPC that atomically inserts the shortlist row and matching activity event. A transaction-scoped advisory lock and the existing unique `(workspace_id, opportunity_id)` constraint make retries/concurrent saves idempotent; a legacy save by the same actor can repair a missing `saved` event. Until the migration is applied, the client detects only the specific missing-function response and falls back to a conflict-safe PostgREST upsert plus activity repair, keeping the current preview compatible. Authorization, validation and network errors are never downgraded to the fallback.
- Private pipeline status events: interested, applied, won and dismissed.
- Private notes and follow-up-date events.
- Workspace pipeline overview derived from existing saved-opportunity and activity records: current status counts, the latest scheduled follow-up per saved opportunity (including overdue reminders), and the six most recent events. No additional schema or client-side cross-workspace query is required. Saved-opportunity dates and per-opportunity activity history use the shared `Africa/Dar_es_Salaam` formatter, so they do not shift when a member's browser is set to another timezone.
- Truthful empty state when no published opportunities are available.
- Member-submitted opportunity intake with required original source URLs and evidence; submissions remain private while pending. Date-only deadlines are stored as 23:59:59.999 Africa/Dar_es_Salaam (20:59:59.999Z) so database review and feed expiry share the same boundary; that canonical timestamp is displayed as a date without an invented time.
- Platform-admin review queue with atomic approve-and-publish or reject actions and reviewer notes. Administrators can query pending, approved, rejected or all submissions at the database and search title, source, location, channel, evidence and review notes server-side. The queue uses stable newest-first ordering and bounded 25-row load-more pages; members retain a private history of their own submissions through the same RLS-protected query path. Stale filter and page requests are ignored so slower responses cannot overwrite a newer review view.
- Platform administrator identity is held in the non-exposed `private.platform_admins` allowlist; first-admin bootstrap is documented in `docs/NEXTDOOR_PLUS_ADMIN_BOOTSTRAP.md`.

The browser client uses the existing Vercel variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. It does not expose a service-role key. CI now verifies that the browser Supabase client reads only those two public variables and scans the built `.output/public` assets for server-only Supabase environment names, `sb_secret_` keys, and JWTs whose decoded role is `service_role`. The guard never prints matched credential values and runs after the production build.

## Least-privilege PostgREST grants

The incremental migration `20261127070000_nextdoor_plus_least_privilege_grants.sql` removes broad table privileges from `PUBLIC`, `anon` and `authenticated` on the seven Plus tables, then grants authenticated users only the operations used by the workspace and SECURITY INVOKER admin-review flow. The private administrator allowlist remains inaccessible to browser roles; existing `service_role` grants are deliberately untouched. RLS continues to decide which rows each operation may access.

A read-only inspection of the existing Supabase project on 27 November 2026 found broad direct `anon` grants on several public tables (including profiles, workspaces, memberships, saved opportunities and activity), even though the RLS policies are scoped to authenticated users. The new migration removes those unnecessary table capabilities and keeps the required authenticated operations, including admin-only opportunity inserts and submission updates behind their existing RLS policies.

This migration is committed but has **not** been applied to the existing Supabase project. Apply it only after migration review and explicit release approval; do not treat the preview build as a database deployment.

## Disposable PostgreSQL migration replay

The Nextdoor Plus CI workflow starts an ephemeral PostgreSQL 17 service, creates only the minimal `auth.users`/`auth.uid()` contract and Supabase API roles needed for migration execution, then replays every SQL file in `supabase/migrations` in filename order. The reusable runner is `scripts/verify-nextdoor-plus-migrations.sh`. Its companion `scripts/test-nextdoor-plus-migration-guard.sh` exercises rejected remote/fallback targets and accepted IPv4/IPv6 loopback targets, including the five-second libpq connection timeout; unsafe configurations are asserted not to invoke `psql`.

After replay it asserts:

- RLS is enabled on all seven public Plus tables and the private administrator allowlist.
- Anonymous users cannot read customer profiles, access the private schema, or execute the atomic-save RPC.
- Authenticated users receive the RLS-gated opportunity insert and atomic-save RPC grants, but no direct access to the private administrator allowlist.
- Exposed review and atomic-save RPCs remain SECURITY INVOKER; private membership helpers remain SECURITY DEFINER and executable by authenticated RLS policies only.

This is a disposable PostgreSQL migration/safety replay, not a live Supabase deployment or a substitute for end-to-end Auth/PostgREST testing. It has no connection to the production project and creates no Supabase branch or additional Supabase compute charge.

## Row-level security

RLS is enabled on all seven public tables. The private administrator allowlist also has an explicit deny-client policy and no client table grants. Policies now ensure:
- Users can read and update only their own profile.
- Workspace owners and members can access only their workspaces.
- Membership changes are restricted to self-join for an owned workspace or owner-managed membership.
- Only open, published opportunities are visible to authenticated users.
- Saved opportunities and activity are limited to workspace members.
- Users can create activity only as themselves.
- Opportunity submissions are private to their submitter and platform administrators; only admin-approved submissions can create published feed records.

To avoid recursive RLS policy evaluation, workspace membership/ownership checks use tightly scoped SECURITY DEFINER helper functions in the non-exposed `private` schema. They are executable by authenticated users only. The exposed review RPC functions use SECURITY INVOKER; admin-only RLS policies authorize publication and review writes. The private administrator allowlist has an explicit deny-client policy and no client table grants.



## Reconstructed baseline migrations — 30 November 2026

The repository now contains the three source files whose versions were already recorded in the existing Supabase migration ledger:

- `20261114230006_nextdoor_plus_core_schema.sql`: restores the six original core tables, foreign keys, unique constraints, checks, defaults and indexes.
- `20261114231015_nextdoor_plus_rls_access_policies.sql`: restores authenticated-only RLS on all six core tables and the legacy policy names expected by the subsequent hardening migration.
- `20261114231037_nextdoor_plus_rls_helper_functions.sql`: restores the narrowly scoped `private.is_workspace_member` and `private.is_workspace_owner` SECURITY DEFINER helpers, with an empty search path and authenticated-only execute grants. It replaces the initial owner-only policy expressions with helper-backed workspace membership access.

The reconstruction was based on a read-only inspection of the live project's table/column catalog, constraints, indexes, policies and function definitions, plus the existing fourth hardening migration. The intermediate access policies are deliberately authenticated-only and owner-restrictive until the helper migration expands membership access; the fourth migration then drops those legacy names and installs the current hardened policy set.

These files restore the missing migration source history but are not claimed to be byte-for-byte copies of the unavailable original SQL. They have not been applied to the live Supabase project. A disposable PostgreSQL/Supabase migration replay is still required before clean-project bootstrap is considered validated.

## Known gaps and next work

- The atomic-save migration `20261125090000_nextdoor_plus_atomic_saves.sql`, least-privilege grants migration `20261127070000_nextdoor_plus_least_privilege_grants.sql`, and published-opportunity policy migration `20261202090000_nextdoor_plus_published_opportunity_policy.sql` are committed on the feature branch but are not recorded in the live Supabase migration ledger. All three are covered by disposable PostgreSQL 17 replay; that replay is not live deployment evidence. Apply them only after SQL review, authenticated acceptance testing, a recovery plan, and explicit release approval.
- No published opportunities currently exist in the table. Member submissions are now supported, but an administrator must verify each original source before publication; do not add fabricated listings. Deadline status is computed at read time in the client and does not automatically rewrite database status; admins must still review source pages and close records when appropriate.
- The first platform administrator must be provisioned manually after creating and confirming the owner account; see `docs/NEXTDOOR_PLUS_ADMIN_BOOTSTRAP.md`. The Supabase project currently has no auth users, so no admin has been seeded.
- The first three original core migration SQL files have now been reconstructed from the live PostgreSQL catalog and the existing fourth hardening migration. These are schema-faithful restorations, not byte-for-byte copies of the unavailable originals; the disposable PostgreSQL 17 replay is the current clean-bootstrap validation, but live Auth/PostgREST and two-account QA remain separate release gates.
- Verify email confirmation and password recovery end-to-end against the Supabase Auth redirect and SMTP settings.
- Add automated tests for cross-workspace isolation and all write policies; client-side filtering, source validation, refresh coordination and profile-upsert behavior now have unit coverage.
- Replace the small direct Auth/PostgREST wrapper with `@supabase/supabase-js` once the package and Bun lockfile can be regenerated together.
- Add automated tests for cross-workspace isolation and all write policies; the workspace overview currently has unit coverage for latest-status aggregation, follow-up replacement/ordering, and saved-only activity.
- Run lint, typecheck, tests and production build; complete browser QA.

## Release safety

The Nextdoor Plus pull request remains draft. Its Vercel preview is not production. Do not merge or promote it until authentication, RLS isolation, tests and existing public-site regression checks pass. Existing quote/contact flows remain unchanged.


### Latest progress — 30 November 2026

- Reconstructed the three missing original baseline migration source files using read-only live PostgreSQL catalog evidence and the existing fourth RLS hardening migration.
- Added static migration-chain tests covering all six core tables, constraints/indexes, RLS enablement, authenticated-only policies, helper-function search-path/grants and hand-off of legacy policy names to the hardening migration.
- Added the baseline test to focused ESLint and TypeScript CI coverage.
- Added `scripts/verify-nextdoor-plus-migrations.sh` and an ephemeral PostgreSQL 17 service to the push CI workflow. It creates a minimal Auth contract, replays all migration files in order, and asserts RLS coverage, browser grants and SECURITY INVOKER/DEFINER boundaries without connecting to Supabase.
- Removed a duplicated trailing SQL fragment from the existing opportunity-intake migration discovered during full-file review; this fragment would have broken a clean migration replay.
- No live schema change was performed. The remote project already records the three migration versions as applied; the repository source files now restore clean-bootstrap history. Disposable-database replay remains a required validation step.
- Vercel preview status for latest commit `208d29d` is successful. The workflow-run lookup did not expose a PR-triggered run for this push, so a fresh GitHub Actions result is not claimed.
- PR #1 remains draft and unmerged. No production deployment, billing change or public-site modification was performed.


### Latest progress — 1 December 2026

- Rechecked the connected Supabase project: it is ACTIVE_HEALTHY on PostgreSQL 17.11, its API URL matches the existing Vercel `VITE_SUPABASE_URL`, and an enabled publishable client key is present in Vercel for preview, production and development. The Plus browser code continues to use only the URL and publishable key; no service-role credential was requested or added.
- Confirmed that the existing Vercel project already has both public Supabase variables on all deployment targets, so no environment-variable mutation was necessary.
- Inspected GitHub Actions run 46369843185 for commit `56cb7f4`. The PostgreSQL 17 replay failed at the opportunity-intake migration because the `source_url` regular-expression check had an unterminated SQL string literal. The failure occurred before lint, unit tests, production build, public-bundle scan and focused typecheck; those steps were skipped.
- Fixed the missing quote in the migration, added a focused regression test, and wired that test into the Nextdoor Plus lint and TypeScript CI scopes. GitHub Actions [run 46589036616](https://github.com/itecandcompany/screenshot-exact-match/actions/runs/46589036616) passed on commit `5997431`: the full PostgreSQL 17 migration replay and RLS/grant/RPC assertions passed, changed-module ESLint passed, **94 tests across 17 files passed**, the Vite/Nitro production build passed, the public-bundle credential scan passed, and the focused Nextdoor Plus TypeScript check passed.
- The live Supabase database remains unchanged: seven migrations are recorded and all application data tables remain empty. No live DDL, seed data, user creation or administrator bootstrap was performed.
- The feature branch remains 106 commits ahead and 45 behind `main`. Reconciliation is still deferred because the shared-site changes and package/lockfile need a deliberate, tested integration rather than a force update.
- No merge, production deployment, billing change or modification of the existing public NEXTDOOR ADS website was performed.


## Disposable two-user RLS behavior tests

The PostgreSQL 17 migration replay now runs a second, behavior-level SQL test after checking schema metadata and grants: `scripts/verify-nextdoor-plus-rls-isolation.sql`. It creates two synthetic Auth users, two separate workspaces, a published opportunity, an unpublished draft, private submissions, and a test-only platform administrator inside a single transaction. The test switches the request subject with the same `request.jwt.claim.sub` setting used by the disposable `auth.uid()` contract, then verifies:

- Each member can see only their own workspace, shortlist, activity, and non-admin submission history.
- Platform-admin status does not grant access to another customer's workspace data.
- The public opportunity feed excludes drafts.
- A member can save a published opportunity, while repeated saves create exactly one shortlist row and one matching `saved` activity event.
- Cross-workspace saves, draft saves, forged activity writes, and non-admin submission review are rejected by database policies/RPC checks.
- A platform administrator can see the review queue and approve a valid source-backed submission through the exposed SECURITY INVOKER review RPC, with the submission and published opportunity kept consistent.

All fixtures are rolled back. The test uses only the ephemeral PostgreSQL 17 CI service and synthetic identities; it does not create users, seed records, or execute SQL against the connected Supabase project. It complements, but does not replace, live Supabase Auth/PostgREST testing after real accounts are created.

### Latest progress — 2 December 2026

- Reconfirmed the feature branch head and PR #1 before editing: `feature/nextdoor-plus` was at `6ea1f68`; PR #1 remained open, draft and not mergeable. The branch is 108 commits ahead and 45 behind `main`.
- Re-read this architecture document, the current migration chain and the PostgreSQL 17 replay workflow. The live Supabase project still records seven migrations; the security advisor returns no findings. All application data tables and Auth users remain empty. The atomic-save and least-privilege migrations are not applied to the live project.
- Added a two-user, two-workspace behavior test to the disposable PostgreSQL replay. It exercises member isolation, admin/customer boundary separation, published-only feed visibility, atomic save idempotency, rejection of cross-workspace writes, private submission visibility, non-admin review denial and administrator approval through the SECURITY INVOKER RPC. Fixtures are transaction-scoped and rolled back.
- The test is intentionally isolated from the live Supabase project; no Auth user or production data was created.


### Migration replay correction — 2 December 2026

The first behavior-level replay exposed a migration-source gap: workspace and submission isolation passed, but the customer opportunity-feed assertion found no visible published rows. A read-only inspection of the live Supabase `pg_policies` catalog confirmed that the live project has an authenticated `opportunities_select_published` policy with the intended predicate (`status = 'open' AND published_at IS NOT NULL`), while the reconstructed tracked migration chain dropped the earlier policy without recreating it. Added `20261202090000_nextdoor_plus_published_opportunity_policy.sql` to restore that exact policy in clean bootstrap/replay. This migration is committed for review only and has not been applied to the live project. The behavior test will continue to verify that drafts remain hidden and published/open opportunities are visible to authenticated members.


### Migration runner guard regression tests — 5 December 2026

- Added `scripts/test-nextdoor-plus-migration-guard.sh`, which runs the replay runner with a mocked `psql` executable and proves unsafe destinations are rejected before any database client invocation.
- Cases cover comma-separated host fallback, non-loopback hostname, remote `PGHOSTADDR`, an unexpected database name, an out-of-range port and missing password.
- Wired this guard suite ahead of the real PostgreSQL 17 replay in `.github/workflows/nextdoor-plus-ci.yml`. The existing positive migration replay remains the check that the approved local test target still works.
- The tests do not connect to any database and do not change the live Supabase project.

### Latest progress — 7 December 2026

- Bounded PostgreSQL connection establishment in the disposable migration replay runner with an explicit five-second `psql --connect-timeout` setting. This prevents CI or a local verification run from hanging indefinitely when its approved loopback database is unavailable.
- Extended the migration-target guard regression script with a positive-path check: an approved `localhost` / `nextdoor_plus_test` configuration must invoke the mocked client and pass the five-second timeout argument. Existing negative-path cases still prove unsafe targets are rejected before client invocation.
- This is test-runner hardening only. It does not change application runtime, Supabase credentials, database schema or the connected Supabase project.


### Migration timeout portability correction — 8 December 2026

- Inspected the completed GitHub Actions run for the previous feature head. The guard regression suite passed, but the PostgreSQL 17 replay failed before applying migrations because `psql` does not support the `--connect-timeout` CLI option (the option was mistakenly borrowed from another PostgreSQL client).
- Replaced that unsupported flag with libpq's `PGCONNECT_TIMEOUT=5` environment setting, which is inherited by `psql` and bounds connection establishment without relying on a non-existent CLI argument.
- Extended the mocked-client guard test to assert the timeout environment value is exactly five seconds and that the unsupported flag is absent.
- This is confined to disposable CI/local verification. No production database, application runtime, Supabase credential or live migration was changed. Fresh CI is required to confirm the correction.


## Public-site integration regression guard — 13 December 2026

The shared public shell is intentionally part of the same NEXTDOOR ADS experience. The CI workflow runs `scripts/check-nextdoor-plus-site-shell.mjs` before database and application checks. It asserts that the Plus entry remains present exactly once in each of desktop navigation, mobile navigation and footer Explore, that selecting the mobile entry closes its sheet, and that the shared quote CTA, NEXTDOOR ADS home identity, WhatsApp action and branded SVG remain present. This is a source-level integration contract; it does not replace browser-level route/navigation QA, and it does not authorize production changes.

## Live database privilege gate — 15 December 2026

A fresh read-only catalog check confirms RLS is enabled on the Plus tables, but the live project still has broad direct `anon` grants on `profiles`, `workspaces`, `workspace_members`, `saved_opportunities` and `opportunity_activity`. The `authenticated` role also retains broader-than-needed privileges on several of those tables. See [NEXTDOOR_PLUS_LIVE_MIGRATION_AUDIT.md](./NEXTDOOR_PLUS_LIVE_MIGRATION_AUDIT.md) for the exact grants.

The committed `20261127070000_nextdoor_plus_least_privilege_grants.sql` migration is therefore a high-priority security gate, not merely cleanup. It remains unapplied. Do not deploy it without SQL review, a recovery plan, and explicit release approval. Re-verify the live role grants after any approved application.


## Development checkpoint — 23 December 2026

- Re-read the architecture, migration audit, SDK migration contract, feature-branch package manifest and current PR #1 metadata.
- Reconfirmed that the feature branch is 139 commits ahead and 61 behind `main`; PR #1 remains open and draft. The branch is materially diverged, so do not use a blind merge or force-update.
- The feature-branch `package.json` still does not declare `@supabase/supabase-js`, and the tracked `bun.lock` root dependency map also does not include it. The existing browser Auth/PostgREST wrapper remains the runtime implementation. The SDK migration contract is preparation only, not evidence that SDK adoption has happened.
- Corrected the migration status above: three Plus migrations are committed but absent from the live ledger, including the published-opportunity policy migration. Their passing disposable PostgreSQL replay must not be described as live application.
- No Bun resolver was available through the connected GitHub repository operation, so no dependency or lockfile was edited. No live Supabase SQL, Auth settings, administrator records, production website, deployment, billing, or PR merge was changed.
- Next code increment remains a Bun-resolved SDK install and adapter migration in a Bun-capable checkout, followed by the full CI workflow and public-site regression checks.

## Development checkpoint — 25 December 2026

- Re-read this architecture document, the SDK migration contract, the feature-branch package manifest, the latest PR #1 metadata, and the current branch head.
- GitHub reports `feature/nextdoor-plus` at `1f162dff93c6faf5e80b000a462b056210c6234a`, **140 commits ahead / 61 behind** `main`. PR #1 is open, draft and diverged. Do not blind-merge or force-update it.
- GitHub Actions run [#119](https://github.com/itecandcompany/screenshot-exact-match/actions/runs/51264005968), created 23 December 2026 for this exact head, completed successfully. The workflow's lint, tests and production-build job passed.
- The connected Supabase project lookup on 25 December 2026 returned **INACTIVE**. The migration-list request timed out, so the live migration ledger could not be freshly confirmed on this run. The security-advisor endpoint returned no lint findings, but because the project is inactive that response is not treated as a fresh live database security audit.
- Do not restart the paused project, apply migrations, alter Auth settings, or create an administrator as part of this run. Live project access needs to be restored by the project owner; then re-run the migration ledger and role-grant catalog checks before considering any approved SQL change.
- The feature branch still does not declare `@supabase/supabase-js`; `main` does. The existing custom Auth/PostgREST wrapper remains the actual runtime. No SDK or lockfile change was made because a Bun resolver is required and the available GitHub file operation cannot regenerate `bun.lock` safely.
- The current source already contains the integrated `/plus` workspace, opportunity discovery, saving, activity, member submissions and admin review foundations. The next repository increment remains SDK adoption behind the existing adapter contract, in a Bun-capable checkout, after safely reconciling the 61-commit divergence and preserving shared public-site files.
- No live SQL, project restart, Auth configuration, administrator provisioning, production deployment, billing change, PR merge, or public-site change was performed.


## Development checkpoint — 26 December 2026

- Re-fetched PR #1, the feature branch comparison, this architecture document, and the connected Supabase project on 26 December 2026.
- Current PR head is `68a0468b61a1502220b2a688f73389a947793ee`. GitHub comparison reports **141 commits ahead / 61 behind** `main` (`diverged`); PR #1 remains open, draft, unmerged and not mergeable. Shared public-site files remain part of the divergence, so no blind merge/rebase was attempted.
- The connected Supabase account independently lists project `tptxzsynpiiewxmketob` (`nextdoor-ads`) as **INACTIVE**. This confirms the 25 December finding. The live migration ledger and table catalog cannot be freshly queried while inactive. Do not infer that the three outstanding migrations have been applied, and do not treat previous advisor output as a current audit.
- No GitHub Actions run was returned for the exact current head from either push- or pull-request-triggered run lookup. The previous successful CI run is only a historical baseline and is not verification of `68a0468`.
- Official Supabase guidance says Free-plan projects can pause after low database activity; a paused project can be resumed from the Supabase Dashboard while it remains within its restore window. **This run does not assume the project's plan or prove the reason for its INACTIVE state.** The owner should inspect the project overview/status in the dashboard, use the dashboard's Resume project flow only if it explicitly identifies the project as paused, and then wait for the project to report healthy before any database inspection. Do not create a replacement project, change plans, or modify billing as a workaround. If the dashboard reports `RESTORE_FAILED`, follow Supabase's retry-from-backup/support procedure rather than repeatedly retrying; if the state is `COMING_UP` or `RESTORING`, wait and contact support if it remains stuck.
- Supabase references checked on this date: [Project Pausing](https://supabase.com/docs/guides/platform/free-project-pausing) (updated 22 September 2026) and [Restore failed troubleshooting](https://supabase.com/kb/troubleshooting/project-stuck-on-restore-failed-state) (updated 22 December 2026).
- The feature branch still lacks `@supabase/supabase-js`; the SDK migration remains unimplemented. A GitHub-only file edit cannot run Bun or regenerate `bun.lock`, so no partial package/lockfile change was made.
- Next safe sequence after the owner restores access: verify `ACTIVE_HEALTHY`; read the migration ledger, RLS policies and exact grants; export/confirm a recovery point; review the three outstanding migrations; complete Auth and two-account RLS acceptance. Separately, reconcile the 61-commit source divergence in a Bun-capable checkout, install the SDK and regenerate the lockfile together, preserving the current adapter contract and public-site integration.
- No project resume/restart, live SQL, migration, Auth change, admin bootstrap, merge, deployment, billing change or production public-site modification was performed in this run.

## Development checkpoint — 31 December 2026

- Re-read the architecture, live migration audit, package manifest and Nextdoor Plus CI workflow from `feature/nextdoor-plus`.
- Verified commit `a0d80457853a7a79bcefbd0e3a2caa8ed62575f8` (`ci(nextdoor-plus): enforce critical workflow coverage`). GitHub Actions push run [#128](https://github.com/itecandcompany/screenshot-exact-match/actions/runs/52696142935) completed successfully on 30 December 2026. No pull-request-triggered run was returned for that SHA. This confirms the latest previously reported CI-scope guard commit, not a new change made on 31 December.
- The current workflow explicitly runs the public-site shell guard, critical CI-scope contract, migration-target guard, disposable PostgreSQL 17 migration replay, focused ESLint, Vitest, production build, public-bundle credential scan and focused TypeScript check.
- The feature-branch `package.json` still does not declare `@supabase/supabase-js`; the existing custom Auth/PostgREST wrapper remains the runtime. Do not edit `bun.lock` by hand. SDK adoption requires a Bun-capable checkout so the dependency manifest and lockfile can be regenerated and verified together.
- The connected Supabase account's fresh project-detail and project-list lookups both report project `tptxzsynpiiewxmketob` (`nextdoor-ads`) as `INACTIVE`. The live migration ledger and catalog cannot be treated as current while the project is unavailable. The older 14–15 December migration audit is historical evidence only; do not present its migration/grant rows as a fresh 31 December catalog result.
- Official Supabase guidance checked on 31 December 2026: eligible Free-plan projects can be resumed from the dashboard within the documented one-year restore window ([Project Pausing](https://supabase.com/docs/guides/platform/free-project-pausing), updated 22 September 2026). If the dashboard shows `RESTORE_FAILED`, use the documented retry-from-backup/support procedure ([Restore failed troubleshooting](https://supabase.com/kb/troubleshooting/project-stuck-in-restore-failed-state), updated 22 December 2026). The connected status does not establish the plan or exact cause, so no resume, billing, replacement-project or restore action was attempted.
- No source code or database migration was changed in this checkpoint. The next safe implementation increment remains a Bun-resolved Supabase SDK adapter migration after branch reconciliation; live Auth, migration-ledger, grant and two-account RLS acceptance remain blocked until the owner restores the existing project and it reports healthy.
- No merge, deployment, live SQL, project restart, Auth configuration, administrator bootstrap, billing change or production public-site modification was performed.
