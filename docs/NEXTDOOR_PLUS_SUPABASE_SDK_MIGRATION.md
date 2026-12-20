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
