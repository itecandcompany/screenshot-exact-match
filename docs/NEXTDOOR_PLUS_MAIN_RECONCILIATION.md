# Nextdoor Plus — main-branch reconciliation notes

**Reviewed:** 11 December 2026  
**Target branch:** `feature/nextdoor-plus`  
**Pull request:** #1 (draft; do not merge as part of this work)

## Verified branch relationship

GitHub's commit comparison reports `feature/nextdoor-plus` as **127 commits ahead and 61 commits behind `main`**. The branches are diverged. Do not force-update the feature branch or merge/rebase the full divergence without reviewing the resulting shared-file diff.

## Shared-site preservation contract

The current feature-branch `src/components/site-shell.tsx` contains a Nextdoor Plus link in all three customer-facing locations:

- desktop primary navigation;
- mobile sheet navigation;
- footer Explore links.

The current `main` version of the same file does not contain those Plus links. When reconciling this file, preserve the newer main-branch header/footer behavior and reapply the Plus entry in all three locations. Keep the existing NEXTDOOR ADS logo, quote CTA, contact links, WhatsApp behavior and forest-green styling intact.

## Supabase SDK finding

The current `main` `package.json` declares `@supabase/supabase-js@^2.119.0`; the feature-branch `package.json` does not. However, the queried path `src/lib/supabase/client.ts` does not exist on `main`, while the feature branch has its own direct Auth/PostgREST implementation at that path.

Therefore, the dependency declaration alone is not evidence that a ready-to-reuse Plus client implementation exists on main. Before adopting the SDK:

1. inspect the actual SDK usage and initialization paths on main (including any differently named files);
2. preserve the existing `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` contract for the existing Nextdoor Ads Supabase project;
3. never copy a different project's public URL/key pair from main into Plus;
4. keep service-role credentials out of browser code;
5. add the dependency and regenerate `bun.lock` together using Bun, then run the existing migration, RLS, lint, test, build and public-bundle checks.

Do not hand-edit the lockfile or add the package manifest entry alone.

## Integration sequence

1. Reconcile shared public-site files, retaining all existing main behavior and Plus links.
2. Reconcile package/lockfile and SDK initialization as one tested change.
3. Run the full Nextdoor Plus CI workflow and public-site regression checks.
4. Only after successful verification, update the PR's mergeability assessment. Keep PR #1 draft until the owner/admin and live Auth/RLS gates are complete.

## Release boundaries

This review does not authorize a merge, production deployment, live Supabase migration, billing change, or production-site modification. Existing live database migrations remain subject to explicit release approval.


## Latest progress — 12 December 2026

- Reconciled `src/components/site-shell.tsx` against the current `main` version while retaining the Nextdoor Plus entry in desktop navigation, mobile navigation and the footer Explore list.
- Preserved newer main-branch WhatsApp floating action/brand SVG behavior and shared header/footer structure; no public marketing copy, quote/contact routes, logo or brand palette was changed.
- This is a focused shared-file reconciliation only. The full 61-commit branch divergence, SDK adoption and Bun lockfile remain separate work; no broad merge/rebase was attempted.
- The change is committed on `feature/nextdoor-plus`; production build, route regression tests and preview checks must run before treating the integration as verified.
