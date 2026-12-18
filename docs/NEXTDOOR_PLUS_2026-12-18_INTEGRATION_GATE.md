# Nextdoor Plus — 18 December 2026 integration gate

**Repository:** `itecandcompany/screenshot-exact-match`  
**Feature branch:** `feature/nextdoor-plus`  
**Pull request:** [#1](https://github.com/itecandcompany/screenshot-exact-match/pull/1) — keep draft  
**Architecture baseline:** [NEXTDOOR_PLUS_ARCHITECTURE.md](./NEXTDOOR_PLUS_ARCHITECTURE.md)

## Fresh repository review

GitHub's commit comparison on 18 December reports `feature/nextdoor-plus` as **135 commits ahead and 61 commits behind `main`**. The branches are diverged; do not force-update, merge, or rebase without a file-level reconciliation and verification plan.

The existing Plus implementation remains on TanStack Start + React + TypeScript + Tailwind. It includes email/password Auth, confirmation-aware signup, password recovery, session refresh coordination, workspace provisioning, published-opportunity discovery, source validation, shortlist saving, activity/status/notes/follow-ups, member submissions, and an administrator review queue.

The public-site integration is already guarded by `scripts/check-nextdoor-plus-site-shell.mjs` in the feature CI workflow. Preserve the desktop, mobile, and footer Plus links together with the newer public-site header/footer and contact behavior from `main`.

## SDK integration decision

A fresh manifest comparison confirms:

- Feature branch: no `@supabase/supabase-js` dependency.
- `main`: declares `@supabase/supabase-js@^2.119.0`.
- Feature branch: custom `src/lib/supabase/client.ts` implements Auth and PostgREST directly, with explicit session-refresh and missing-atomic-RPC compatibility modules.

Do **not** copy only the dependency declaration. A valid SDK adoption requires:
1. Reconcile the dependency graph against current `main` without replacing the Plus application or public-site integration.
2. Use Bun to regenerate `bun.lock` from the merged manifest; never hand-edit the lockfile.
3. Preserve the existing public browser configuration contract: only `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
4. Preserve signup confirmation, recovery callback, password update, persisted sessions, refresh de-duplication, sign-out/account-switch invalidation, and the atomic-save missing-RPC compatibility behavior.
5. Run the complete PostgreSQL migration replay/RLS assertions, focused TypeScript, ESLint, Vitest, production build, public-bundle credential scan, and public-shell regression guard.

The repository editing route used for this review can read and write GitHub files but does not provide a Bun execution environment. Therefore no SDK dependency or lockfile mutation was made in this run; doing so without a regenerated lockfile and executable checks would leave an unverifiable dependency state.

## Database and account release gates

The existing architecture and 17 December read-only audit record three committed but unapplied Plus migrations:

- `20261125090000_nextdoor_plus_atomic_saves.sql`
- `20261127070000_nextdoor_plus_least_privilege_grants.sql`
- `20261202090000_nextdoor_plus_published_opportunity_policy.sql`

The least-privilege migration is particularly important because prior read-only catalog inspection found broader-than-needed direct browser-role grants on customer tables. RLS remains enabled, but the grant migration must be reviewed against all client operations before any live application.

The first administrator is not pre-seeded. Bootstrap requires a real, confirmed owner account and a trusted SQL action against the private allowlist. No identity should be guessed and no privileged account should be created automatically.

## Work completed in this review

- Re-read the current architecture and 17 December readiness record.
- Re-fetched the feature branch Supabase client, package manifest, public-bundle guard, CI workflow, focused TypeScript configuration, and administrator bootstrap instructions.
- Compared feature and main package manifests; confirmed the SDK dependency mismatch.
- Recomputed branch divergence from GitHub rather than carrying forward older counts.
- No source/runtime code, dependencies, database state, or public website were changed.

## Next implementation step

Perform the SDK and shared-branch reconciliation in a Bun-capable checkout with both refs available. First reconcile `package.json`, `bun.lock`, `src/components/site-shell.tsx`, `src/routes/index.tsx`, and `src/styles.css`; then migrate the Plus client in a focused commit and run all checks above.

## Release boundary

PR #1 remains draft. No merge, production deployment, live database migration, billing change, owner/admin provisioning, or production public-site modification was performed.
