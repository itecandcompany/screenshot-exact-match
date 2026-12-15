# Nextdoor Plus — live migration ledger audit

**Audit date:** 14 December 2026  
**Supabase project:** `nextdoor-ads` (`tptxzsynpiiewxmketob`)  
**Method:** read-only project metadata and migration-ledger inspection. No SQL was applied.

## Project health

The connected project reports `ACTIVE_HEALTHY`, PostgreSQL 17.11, region `eu-west-1`.

## Migration versions recorded as applied

The Supabase migration ledger currently contains these nine versions:

| Version | Migration |
| --- | --- |
| `20261114230006` | `nextdoor_plus_core_schema` |
| `20261114231015` | `nextdoor_plus_rls_access_policies` |
| `20261114231037` | `nextdoor_plus_rls_helper_functions` |
| `20261114231147` | `nextdoor_plus_rls_policy_hardening` |
| `20261117065727` | `nextdoor_plus_opportunity_intake` |
| `20261117070001` | `nextdoor_plus_review_invoker_hardening` |
| `20261117070109` | `nextdoor_plus_query_indexes` |
| `20261208104805` | `create_client_enquiries` |
| `20261208105119` | `admin_access_client_enquiries` |

The last two entries are existing public-site client-enquiry migrations; they are not Nextdoor Plus migrations.

## Nextdoor Plus migrations present in the feature branch but not in the live ledger

| Version | Migration | Purpose |
| --- | --- | --- |
| `20261125090000` | `nextdoor_plus_atomic_saves` | Transactional, idempotent save plus activity event |
| `20261127070000` | `nextdoor_plus_least_privilege_grants` | Remove unnecessary direct anonymous table grants |
| `20261202090000` | `nextdoor_plus_published_opportunity_policy` | Published/open opportunity read policy |

These three files are committed in `feature/nextdoor-plus` and included in the disposable PostgreSQL 17 migration replay. The successful replay verifies migration-chain compatibility and the included local RLS assertions; it does **not** mean the migrations are applied to the connected Supabase project.

## Release decision

Do not apply these migrations as part of routine feature development. They change live database behavior and require an explicit release approval after reviewing the exact SQL diff, checking current live policies/grants, confirming a recovery plan, and completing authenticated two-account QA. Keep the application compatibility path for the missing atomic-save RPC until the corresponding migration is approved and applied.

## Remaining live acceptance gates

- Confirm the intended owner account, complete email confirmation, and provision the first administrator using [NEXTDOOR_PLUS_ADMIN_BOOTSTRAP.md](./NEXTDOOR_PLUS_ADMIN_BOOTSTRAP.md).
- Run live Auth confirmation/password-reset QA and two-account workspace isolation tests.
- Review the three unapplied migrations against the live catalog before any approved rollout.
- Reconcile the feature branch with current `main` without losing the shared public-site changes or Nextdoor Plus navigation.

This audit contains no credentials, access tokens, or service-role material.

## Fresh catalog privilege verification — 15 December 2026

A second read-only inspection was performed against the connected project after confirming its project reference and PostgreSQL health. This queried `pg_class.relrowsecurity` and `information_schema.role_table_grants`; no database writes were issued.

### RLS state

RLS is enabled on all seven public Plus tables and on `private.platform_admins`.

### Direct browser-role grants still present

The live catalog confirms the least-privilege migration is not applied. In particular, the `anon` role still has the following direct table privileges:

| Table | Live `anon` privileges |
| --- | --- |
| `profiles` | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| `workspaces` | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| `workspace_members` | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| `saved_opportunities` | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| `opportunity_activity` | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |

The `authenticated` role also retains broad privileges on these five tables. Its live grants are narrower on `opportunities` (INSERT, SELECT) and `opportunity_submissions` (INSERT, SELECT, UPDATE).

This is a capability-hardening gap even though RLS is enabled: row policies remain the row-access boundary, but broad table grants expose unnecessary operations to PostgREST roles and increase the impact of any future policy mistake. The migration `20261127070000_nextdoor_plus_least_privilege_grants.sql` explicitly revokes these privileges and grants only the operations required by the workspace.

### Required action and boundary

Treat the least-privilege migration as a **high-priority production security change**. Before it is applied, review the full SQL and verify its grants against every client operation and SECURITY INVOKER RPC. Then obtain explicit release approval, arrange a recovery plan, apply in a controlled window, and immediately re-query the grants and exercise authenticated flows.

Do not interpret RLS being enabled as proof that the direct-grant hardening is complete. Do not apply the migration during this development run; the user explicitly prohibited live database changes without approval.
