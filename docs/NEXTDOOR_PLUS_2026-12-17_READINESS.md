# Nextdoor Plus — 17 December 2026 readiness recheck

**Repository:** `itecandcompany/screenshot-exact-match`  
**Branch:** `feature/nextdoor-plus`  
**Pull request:** [#1](https://github.com/itecandcompany/screenshot-exact-match/pull/1) (keep draft)  
**Supabase project:** `nextdoor-ads` (`tptxzsynpiiewxmketob`)  
**Inspection:** read-only; no database writes or deployment actions.

## Repository state

GitHub comparison reports the feature branch as **134 commits ahead and 61 commits behind `main`**. The branches remain diverged. The feature branch architecture and reconciliation notes were reviewed. The implementation remains TanStack Start + React + TypeScript + Tailwind; do not migrate it to Next.js.

The feature branch `package.json` does not currently declare `@supabase/supabase-js`. The current `main` manifest does declare `^2.119.0`. The feature branch's existing browser client is `src/lib/supabase/client.ts`; it implements Auth and PostgREST directly and has session-refresh, account-switch, recovery, and atomic-save compatibility behavior. The SDK is not a drop-in replacement: adopt it only with a regenerated Bun lockfile and tests proving those behaviors remain intact.

## Live Supabase state

The connected project reports `ACTIVE_HEALTHY`, PostgreSQL 17.11, region `eu-west-1`.

The migration ledger still lists nine applied entries: the seven original Plus schema/policy/intake/index migrations and two existing public client-enquiry migrations. It does **not** list these three committed Plus migrations:

- `20261125090000` — atomic opportunity save plus activity event;
- `20261127070000` — least-privilege browser-role grants;
- `20261202090000` — published/open opportunity read policy.

A fresh read-only catalog query on 17 December confirms RLS is enabled on all seven Plus public tables. It also confirms broad direct `anon` and `authenticated` grants remain on `profiles`, `workspaces`, `workspace_members`, `saved_opportunities`, and `opportunity_activity`. The live `opportunities` grants remain authenticated INSERT/SELECT; `opportunity_submissions` remains authenticated INSERT/SELECT/UPDATE. This matches the previously documented grant-hardening gap; it is not evidence that RLS is bypassed, but it is an unnecessary privilege surface.

## Safe next actions

1. Reconcile the 61-commit divergence by reviewing shared-file changes; preserve the Plus desktop, mobile, and footer links and all newer public-site behavior.
2. Integrate the official Supabase SDK only in a focused source change with `bun install`/lockfile regeneration and full tests. Keep `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` as the only browser Supabase configuration; never expose service-role material.
3. Review the three unapplied SQL migrations against live policies, grants, RPC dependencies, and every client operation.
4. Complete confirmed-owner email confirmation, first-admin bootstrap, password recovery, and live two-account RLS testing.

## Release boundary

No live migration was applied. No administrator was provisioned. No merge, production deployment, billing change, or production-site change was performed. The three outstanding migrations and administrator bootstrap remain gated on explicit release approval and the confirmed owner identity.
