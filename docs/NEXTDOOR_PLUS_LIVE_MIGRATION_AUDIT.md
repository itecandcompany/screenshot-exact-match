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
