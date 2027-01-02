# Nextdoor Plus — Supabase SDK migration contract

**Status:** implementation preparation; no dependency or runtime change in this commit.

## Scope

Adopt `@supabase/supabase-js` in the existing TanStack Start application without changing the public NEXTDOOR ADS site, customer data model, route structure, or release state. This is an SDK migration of the existing Plus data layer, not a Next.js migration or a replacement product.

The current feature branch's `src/lib/supabase/client.ts` is a browser-only Auth/PostgREST wrapper. The current `main` package manifest declares `@supabase/supabase-js@^2.119.0`; the feature branch package manifest does not. The feature branch must not copy `main`'s lockfile or unrelated dependency changes as a substitute for a Bun-resolved install.

## Public client configuration

The browser client may read exactly:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

The project reference remains `tptxzsynpiiewxmketob`. Do not copy the public URL/key for any other project from `main`. Never add a service-role key, secret key, database password, Supabase access token, or server credential to `VITE_*` variables, browser modules, test fixtures, or generated public assets.

Create the SDK client in a browser-safe module with explicit auth storage/persistence and refresh settings. Do not initialize an admin client in this module. Keep server-only credentials, if ever needed by a separately authorized server workflow, outside the client bundle and outside this migration's scope.

## Existing behavior that must be preserved

| Current wrapper behavior | SDK migration acceptance condition |
|---|---|
| `signIn` | Email/password sign-in returns the same normalized user/session contract used by the route. |
| `signUp` | Confirmation-required signup remains a no-session state; do not assume a session is returned. |
| `sendPasswordReset` | Redirect returns to the existing `/plus` route on the current origin; no arbitrary redirect URL is accepted. |
| `consumeRecoverySession` | Recovery callback is consumed once, validated, and removed from the visible URL after successful verification. |
| `updatePassword` | Password update uses the authenticated recovery session. |
| `getSession` | Expired/invalid sessions are handled predictably; account identity is checked before workspace requests. |
| `signOut` | Local session is cleared even if the remote logout request fails. |
| `restRequest` | Authenticated operations remain scoped to the currently stored user; RLS remains the authorization boundary. |
| `loadWorkspace` | Existing first-login profile/workspace/member provisioning and returning-profile preservation remain intact. |
| `saveOpportunity` | Atomic RPC remains preferred; only the specific missing-function response may activate the existing compatibility fallback. |
| Submission review | Existing SECURITY INVOKER RPC calls and server-enforced administrator authorization remain unchanged. |

## Required implementation sequence

1. Confirm the target branch head and inspect the complete current `bun.lock` format.
2. Add the exact SDK dependency to the feature branch package manifest.
3. Run Bun's dependency resolver in a Bun-capable checkout and commit the resulting lockfile with the manifest. Do not hand-edit lockfile entries.
4. Implement the SDK adapter behind the existing exported functions so route/components do not need a broad rewrite.
5. Preserve the current `AuthSession` and workspace-facing types at the adapter boundary unless a tested, intentional type migration is required.
6. Remove the custom token refresh implementation only after SDK refresh, storage, multi-tab, account-switch and sign-out behavior has equivalent tests.
7. Keep the atomic-save compatibility fallback narrow; do not treat authorization, validation, network, or database errors as a missing migration.
8. Run the complete feature workflow and compare public navigation, quote/contact behavior and the built browser bundle.

## Acceptance checks

- [ ] `bun install --frozen-lockfile` succeeds from a clean checkout.
- [ ] Sign-in, sign-up with and without email confirmation, password recovery, password update and sign-out are covered.
- [ ] Concurrent refresh requests do not rotate a refresh token more than once per account.
- [ ] A stale tab or account switch cannot issue a workspace request using another account's token.
- [ ] Workspace provisioning remains idempotent and does not overwrite an existing display name.
- [ ] Opportunity feed, saved list, activity, profile and submissions still use the existing RLS-protected project.
- [ ] Atomic save uses the RPC when available and only falls back for the exact missing-function error.
- [ ] Existing migration replay, two-user RLS behavior tests, ESLint, Vitest, focused TypeScript and production build pass.
- [ ] Public-bundle scan confirms no server-only credential material.
- [ ] Desktop, mobile and footer Plus links and existing public-site quote/contact behavior remain intact.

## Release boundaries

This migration contract authorizes repository work only. It does not authorize applying the three outstanding migrations to the live Supabase project, creating an administrator, changing Auth/SMTP redirect settings, deploying to production, merging PR #1, or changing billing. Live email confirmation/recovery and two-account PostgREST acceptance testing remain separate release gates after the intended owner account is confirmed.


## Framework-specific SSR boundary — verified 1 January 2027

The current official Supabase TanStack Start quickstart (updated 3 December 2026) installs both `@supabase/supabase-js` and `@supabase/ssr`, uses a browser client for browser components, and a cookie-aware server client for loaders/server functions. Supabase's current server-side auth guidance also notes that TanStack Start runs matched route `beforeLoad` and `loader` logic on the server for the initial request; protected routes must explicitly verify claims/session in their server-side route guard. Do not transplant Next.js middleware or cookie APIs into this repository.

For this migration, keep the existing browser-only wrapper stable as the first adapter step. Introduce `@supabase/ssr` and a request-scoped server client only where an actual server loader/server function needs authenticated data. The server client must read/write the TanStack Start request's cookies using the supported Start server APIs, and server-only imports must remain behind server-function boundaries. Never put a service-role credential in either client; the server client uses the same public project URL and publishable key with the user's cookie-backed session. Do not create a long-lived module-global server client because cookies and auth identity are request-specific.

References checked 1 January 2027:
- Supabase, [Use Supabase with TanStack Start](https://supabase.com/docs/guides/getting-started/quickstarts/tanstack), updated 3 December 2026.
- Supabase, [Create a Supabase client for SSR](https://supabase.com/docs/guides/auth/server-side/creating-a-client), current guidance checked 1 January 2027.

## Run checkpoint — 1 January 2027

- Re-read this contract, the architecture document, package manifest and CI workflow on `feature/nextdoor-plus`. The app is TanStack Start + React + TypeScript + Tailwind; the manifest still does not declare `@supabase/supabase-js` or `@supabase/ssr`, and the existing browser Auth/PostgREST wrapper remains in place.
- GitHub comparison reports the feature branch is diverged from `main`: 150 commits ahead and 61 behind. Do not rebase or merge automatically; the branch contains shared public-shell changes and needs a reviewed integration plan.
- The last known feature-branch head checkpoint `92bdbbcd782419750cbb7886e697c830848bb06f` has a successful push workflow, run #129. No pull-request-triggered workflow was returned for that SHA. This is historical evidence for that exact SHA only, not a check for any later commit.
- The connected Supabase project `tptxzsynpiiewxmketob` currently reports `INACTIVE`. A fresh migration-ledger request timed out, so live migration history, grants and schema cannot be asserted. No database write, project resume, replacement project, billing action or live Auth change was attempted.
- No package or lockfile change was made: a correct SDK dependency change requires Bun to resolve and regenerate the committed lockfile as one atomic repository change. The current environment did not provide a safe Bun checkout path through the connected GitHub file operations.
- Next safe code step: complete the SDK adapter and Bun lockfile together in a Bun-capable checkout, keeping route/component contracts stable; then run the full CI workflow. Live two-account Auth/PostgREST acceptance remains blocked until the owner restores the existing project and it reports healthy.


## Run checkpoint — 2 January 2027

- Re-reviewed PR #1, `docs/NEXTDOOR_PLUS_ARCHITECTURE.md`, this SDK migration contract, the feature-branch package manifest, the public-config validator/tests, the CI coverage guard, and the workflow file.
- GitHub reports PR #1 is still open and draft, with `feature/nextdoor-plus` at `433e982b36f6ba6a9b385acfb7e7e55b699f5ef8`. The latest comparison is **151 commits ahead / 61 behind** `main`; the branches remain diverged and the PR is not mergeable. No rebase or merge was attempted.
- Exact-head push workflow **#130** for `433e982` completed successfully on 1 January 2027. This validates the existing CI workflow at that SHA, including the disposable PostgreSQL 17 migration replay, lint, tests, production build, public-bundle scan and focused TypeScript job as configured. It does not validate any later commit.
- A fresh connected-account lookup on 2 January reports the existing project `tptxzsynpiiewxmketob` (`nextdoor-ads`, `eu-west-1`, PostgreSQL 17.11) as **INACTIVE**. A direct migration-ledger lookup failed with a connection timeout. The live applied migration set and current grants therefore remain unverified on this run; older audit entries must not be treated as fresh evidence.
- The feature-branch `package.json` still does not declare `@supabase/supabase-js` or `@supabase/ssr`. No package/lockfile change was made because the available repository operations do not provide a Bun checkout/resolver; adding a manifest entry without a Bun-generated lockfile would break frozen installs. The browser config contract remains limited to `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
- No project resume, SQL, live migration, Auth configuration, administrator bootstrap, billing action, production deployment, merge, or production public-site modification was performed.

### Next safe increment

1. Obtain a Bun-capable checkout of the exact feature head and implement the SDK adapter plus regenerated `bun.lock` atomically, preserving the existing Auth/session/account-switch/atomic-save contracts.
2. Keep live Supabase operations blocked until the project owner restores the existing project and a fresh detail lookup reports `ACTIVE_HEALTHY`; then inspect the migration ledger and grants before proposing any DDL.
3. Reconcile the 61-commit divergence through reviewed shared-file changes, retaining current `main` public-site behavior and all three Plus navigation entry points. Keep PR #1 draft until live Auth and two-account RLS acceptance gates pass.
