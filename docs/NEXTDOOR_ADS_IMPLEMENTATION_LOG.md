# NEXTDOOR ADS — Implementation Log

Last updated: 8 December 2026

This file records verified implementation work for the existing NEXTDOOR ADS application. It distinguishes deployed work from planned work and from items that still require owner-side verification.

## Product direction

- Business model: hybrid — self-service AI-assisted creative tools plus managed creative services.
- Initial market: Tanzania, with East Africa as the next expansion market.
- Core audience: small businesses and growing brands.
- Brand direction: forest green and lime green.
- Existing stack retained: TanStack Start, React, TypeScript, Tailwind CSS, Vercel, Supabase project, and Resend. This is not a rebuild.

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

### 2. Enquiry delivery improvements

- Updated `src/routes/api.quote.ts`.
- Kept server-side Zod validation and studio notification through Resend.
- Added a separate customer receipt email after the studio notification succeeds.
- Customer confirmation is best-effort: a temporary receipt-email failure does not discard a successfully delivered studio enquiry.
- Added the honeypot check to the endpoint. A filled honeypot is silently accepted without sending email.
- Kept the recipient address server-controlled; the browser cannot choose the studio inbox.
- Kept customer-provided values escaped before inserting them into HTML email.
- Updated `src/components/quote-form.tsx` to show whether the customer confirmation email was also sent.
- Updated `README.md` with the email workflow and current limitations.

Commits:
- `9138123e51a256f5c37d9cd51722d3dafdce98ab` — Send customer confirmation for project enquiries.
- `63604c8f24dfc49cebdd5d65190a332c8250904e` — Show customer email confirmation status.
- `54541ad9308d1e68f3b3f4708e1e26a766a8f81c` — Document customer enquiry confirmation workflow.

## Deployment verification

- Vercel project: `nextdoor-ads`.
- Production alias: https://nextdoor-ads.vercel.app
- Latest verified deployment at the time of this log: READY.
- Deployment ID: `dpl_4puvq1TQu2m78oe6qvag3bLxkBet`.
- Deployed commit: `54541ad9308d1e68f3b3f4708e1e26a766a8f81c`.
- Vercel reports the production alias on that deployment with no alias error.
- A live form submission and receipt delivery have not yet been performed as part of this implementation session. Environment-variable presence was checked without exposing secret values; actual Resend delivery still needs a controlled test.

## Existing infrastructure observed

- Vercel production environment includes entries for `RESEND_API_KEY`, `RESEND_TO_EMAIL`, `GEMINI_API_KEY`, `VITE_SUPABASE_URL`, and `VITE_SUPABASE_PUBLISHABLE_KEY`. Secret values were not read or exposed.
- Supabase project `nextdoor-ads` is active and healthy.
- Its current public schema includes `profiles`, `workspaces`, `workspace_members`, `opportunities`, `saved_opportunities`, `opportunity_activity`, and `opportunity_submissions`, all with RLS enabled.
- No dedicated client enquiry / CRM table was found in the current public schema.
- Existing database migrations include the Nextdoor Plus core schema and opportunity-intake/RLS migrations. These should be preserved; no database migration has been applied for the client CRM.
- The current quote flow sends email but does not yet persist enquiry records.

## Not yet implemented

- Durable enquiry / lead records in Supabase.
- Admin-only lead inbox, assignment, statuses, notes, and follow-up reminders.
- Customer authentication and a client portal.
- Business profiles and customer workspaces for the creative-services workflow.
- Project records, file delivery, approval/revision history, quotes, invoices, and payment tracking.
- Persistent rate limiting / Turnstile protection.
- Subscription billing, referral tracking, and customer retention analytics.
- Real product artwork previews and confirmed package prices.
- A controlled end-to-end test confirming both studio and customer emails arrive in the intended inboxes.

## Next implementation sequence

1. Map the existing Supabase auth, RLS helper functions, and workspace policies before extending the database.
2. Add a dedicated enquiries data model and secure server-side write path without exposing service credentials.
3. Build a server-protected admin lead inbox with status changes and follow-up notes.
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
