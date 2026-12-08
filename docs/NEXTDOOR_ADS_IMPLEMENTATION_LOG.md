# NEXTDOOR ADS — Implementation Log

Last updated: 8 December 2026

This file records verified implementation work for the existing NEXTDOOR ADS application. It distinguishes deployed work from planned work and from items that still require owner-side verification.

## Product direction

- Business model: hybrid — self-service AI-assisted creative tools plus managed creative services.
- Initial market: Tanzania, with East Africa as the next expansion market.
- Core audience: small businesses and growing brands.
- Brand direction: forest green and lime green.
- Existing stack retained: TanStack Start, React, TypeScript, Tailwind CSS, Vercel, Supabase, and Resend. This is not a rebuild.

## Completed implementation

### 1. Products catalogue

- Added `src/routes/products.index.tsx`.
- Added the Products entry to the shared navigation in `src/content/site.ts`.
- Added four starter catalogue categories: Promotional Posters, Social Media Creative, Product Advertising, and Campaign Packages.
- Added quote-enquiry paths and WhatsApp enquiry support.
- Avoided inventing product artwork, portfolio proof, or unconfirmed prices. Real creative previews and confirmed prices remain owner-supplied content.

Commits:
- `8a30ca3430f8a4c49471d142a9250d0b2f0ae800` — Add initial creative products catalogue page.
- `50ed196b3b4a5d66be1d00b35cf7dfbb3a8ab637` — Add Products to primary navigation.
- `6c17dbe80461e2da6fc538775a8ca2a5a0f4dbf8` — Polish Products catalogue route.

### 2. Enquiry delivery and protection

- Updated `src/routes/api.quote.ts`.
- Kept server-side Zod validation and server-controlled studio recipient.
- Added a separate customer receipt email attempt.
- Added server-side honeypot handling; automated submissions that fill the hidden field are silently ignored.
- Kept HTML escaping for customer-supplied email content.
- Kept a best-effort in-memory per-instance request limit.
- Updated `src/components/quote-form.tsx` to show the result of database capture, studio notification, and customer receipt separately.

Commits:
- `9138123e51a256f5c37d9cd51722d3dafdce98ab` — Send customer confirmation for project enquiries.
- `63604c8f24dfc49cebdd5d65190a332c8250904e` — Show customer email confirmation status.
- `54541ad9308d1e68f3b3f4708e1e26a766a8f81c` — Document customer enquiry confirmation workflow.
- `58a5a14a0e77b4832118251a0766c48424a28fad` — Persist project enquiries securely in Supabase.
- `a2e99f9697ae8fedad90bb19f4e94314ed618117` — Reflect saved lead and notification delivery status.

### 3. Persistent lead capture in Supabase

- Added the `public.client_enquiries` table to the existing `nextdoor-ads` Supabase project.
- Migration: `20261208104805_create_client_enquiries`.
- Captures customer name, business, email, phone, selected service, budget, preferred contact method, project description, and optional AI audit report.
- Includes lead status, internal notes, and follow-up timestamp fields for the admin workflow that will be built next.
- Added indexes for chronological enquiry listing and status-based filtering.
- Enabled RLS.
- Granted `anon` and `authenticated` INSERT only; public users cannot read, update, or delete enquiry records.
- Granted full table access to the server-side `service_role` only.
- The public insert policy enforces the default `new` status and prevents public callers from setting internal notes or follow-up dates.
- API endpoint now saves the lead with the Supabase publishable key; it reads build-time Vite variables first and falls back to the server-side `SUPABASE_URL` / `SUPABASE_PUBLISHABLE_KEY` convention already used by the generated integration. No service-role key was added to the application or browser.
- Database verification: a test INSERT under the `anon` role succeeded inside a transaction that was rolled back. The attempted INSERT ... RETURNING was correctly denied because public SELECT is intentionally not granted.
- Supabase security advisor returned no findings after the migration.

Migration `20261208104805_create_client_enquiries` was applied directly to the hosted project and recorded in Supabase migration history. No destructive changes were made to the existing Nextdoor Plus tables or policies.

### 4. Protected studio lead inbox

- Added `src/routes/admin.index.tsx` at `/admin`.
- Added email magic-link sign-in using the existing Supabase Auth client; it requires an existing account.
- The page checks the existing `public.is_platform_admin()` RPC before requesting any enquiry rows.
- Added status updates, follow-up date, and internal notes editing.
- The page is not linked in public navigation and sends `noindex,nofollow`.
- Added an administrator-only SELECT policy and administrator-only UPDATE policy on `client_enquiries`, using the existing `private.is_platform_admin()` helper.
- Authenticated users receive SELECT/UPDATE grants, but RLS returns no lead access unless the server-managed `private.platform_admins` allowlist includes their user ID.
- Migration: `20261208105119_admin_access_client_enquiries`.
- Verification: the public admin-check RPC is executable by authenticated users; RLS policies are present; Supabase security advisor returned no findings.
- Important setup blocker: the platform admin allowlist currently contains zero users. No account can view leads until the owner identifies the Supabase Auth account to authorize. This has intentionally not been guessed or auto-assigned.

### 5. Documentation

- Updated `README.md` with the current Products, enquiry email, Supabase capture, access-control, verification, and outstanding-work details.
- Added this implementation log at `docs/NEXTDOOR_ADS_IMPLEMENTATION_LOG.md`.

Commits:
- `def9e7a87d5c001d7286fe542ef445b1d9c464e8` — Add ongoing Nextdoor Ads implementation log.
- `3a34ead4eb03522a66884cf700b935a7cc63d506` — Document secure Supabase enquiry storage.
- `9a3719aeafbffbdd784e4e96f030324c41e86b2c` — Align server Supabase configuration with app integration.
- `82214d7e58d706c4fe2fcfbd4c6a7abef01218ae` — Add protected studio enquiry management dashboard.
- `167d98784e338ca37ed571686b64ad2c1b2d53a1` — Document protected studio admin dashboard.
- `bc795049fbb9909c9a304807562593e1997bcfd9` — Log protected studio admin and RLS implementation.

## Deployment verification

- Vercel project: `nextdoor-ads`.
- Production alias: https://nextdoor-ads.vercel.app
- Latest verified application-code deployment: READY.
- Deployment ID: `dpl_2PtKUBR7fvDt911f4YAzwCXsefDX`.
- Deployed commit: `82214d7e58d706c4fe2fcfbd4c6a7abef01218ae` — protected admin lead inbox.
- The production alias was attached to the READY deployment with no alias error.
- The subsequent documentation-only commits are being deployed separately.
- The Supabase migrations are applied; anonymous insert-only access was tested in a rolled-back transaction and the security advisor returned no findings.
- A controlled production form submission and actual Resend inbox delivery have not yet been performed in this session.

## Existing infrastructure observed

- Vercel production environment has entries for `RESEND_API_KEY`, `RESEND_TO_EMAIL`, `GEMINI_API_KEY`, `VITE_SUPABASE_URL`, and `VITE_SUPABASE_PUBLISHABLE_KEY`. Secret values were not read or exposed.
- Supabase project `nextdoor-ads` is active and healthy.
- Existing public tables include `profiles`, `workspaces`, `workspace_members`, `opportunities`, `saved_opportunities`, `opportunity_activity`, and `opportunity_submissions`, all with RLS enabled.
- Existing Nextdoor Plus schema and migrations were preserved.

## Not yet implemented

- Administrator allowlist activation for the owner's Supabase Auth account.
- Lead assignment and follow-up reminder notifications (the current dashboard stores follow-up dates but does not send reminders).
- Customer authentication and a client portal.
- Business profiles and customer workspaces for creative-service delivery.
- Project records, file delivery, approval/revision history, quotes, invoices, and payment tracking.
- Persistent rate limiting / Turnstile protection.
- Subscription billing, referral tracking, and customer retention analytics.
- Real product artwork previews and confirmed package prices.
- Controlled end-to-end production test confirming the row is stored and both studio and customer emails arrive.

## Next implementation sequence

1. Add the owner's existing Supabase Auth user ID to `private.platform_admins` after the owner confirms the correct account.
2. Run a controlled admin login and verify that only the allowlisted account can view and update leads.
3. Add lead assignment and automated follow-up reminders.
4. Add customer accounts and a lightweight client project hub.
5. Add project files, creative review, approval/revision history, and quote/invoice records.
6. Add billing and recurring packages only after the core client workflow is reliable.
7. Add real catalogue artwork and final pricing when owner-approved assets and figures are supplied.

## Safety and release notes

- Never place Resend or Supabase service-role secrets in client-side variables or browser code.
- Do not expose one customer's enquiry, files, or project to another customer.
- Enforce admin roles server-side and retain RLS for customer-owned data.
- Do not mark invoices paid based only on a customer-entered payment reference.
- Do not invent testimonials, client outcomes, prices, or campaign-performance metrics.
- Verify the production build and run a controlled email test after each relevant release.
