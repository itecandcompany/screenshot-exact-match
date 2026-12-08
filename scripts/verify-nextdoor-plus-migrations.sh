#!/usr/bin/env bash
set -euo pipefail

: "${PGHOST:=127.0.0.1}"
: "${PGPORT:=5432}"
: "${PGUSER:=postgres}"
: "${PGDATABASE:=nextdoor_plus_test}"
: "${PGPASSWORD:?Set PGPASSWORD for the disposable PostgreSQL instance}"

# This replay creates roles, schemas and fixtures. Accept only a single,
# explicit loopback host; libpq also accepts comma-separated host lists, so
# broad 127.* matching could otherwise permit a remote fallback host.
case "$PGHOST" in
  localhost|127.0.0.1|::1) ;;
  *)
    echo "Refusing migration replay: PGHOST must be localhost, 127.0.0.1 or ::1." >&2
    exit 1
    ;;
esac

# PGHOSTADDR overrides hostname resolution in libpq. Validate it independently
# before removing it, and discard service-file overrides so connection routing
# cannot be silently redirected away from the disposable local database.
if [[ -n "${PGHOSTADDR:-}" && "$PGHOSTADDR" != "127.0.0.1" && "$PGHOSTADDR" != "::1" ]]; then
  echo "Refusing migration replay: PGHOSTADDR must be 127.0.0.1 or ::1." >&2
  exit 1
fi
unset PGHOSTADDR PGSERVICE PGSERVICEFILE

if [[ "$PGDATABASE" != "nextdoor_plus_test" ]]; then
  echo "Refusing migration replay: PGDATABASE must be nextdoor_plus_test." >&2
  exit 1
fi

if [[ ! "$PGPORT" =~ ^[0-9]+$ ]] || (( PGPORT < 1 || PGPORT > 65535 )); then
  echo "Refusing migration replay: PGPORT must be an integer from 1 to 65535." >&2
  exit 1
fi

# libpq reads PGCONNECT_TIMEOUT; psql itself does not provide a
# --connect-timeout command-line option.
export PGCONNECT_TIMEOUT=5

psql_cmd=(
  psql
  --no-psqlrc
  --set ON_ERROR_STOP=1
  --host "$PGHOST"
  --port "$PGPORT"
  --username "$PGUSER"
  --dbname "$PGDATABASE"
)

# Minimal Supabase Auth contract for migration replay. This is an isolated
# PostgreSQL test database, not the connected production Supabase project.
"${psql_cmd[@]}" <<'SQL'
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;

create schema auth;
create table auth.users (
  id uuid primary key,
  email text,
  email_confirmed_at timestamptz
);

create or replace function auth.uid()
returns uuid
language sql
stable
as $function$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
$function$;

grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;
grant usage on schema public to anon, authenticated, service_role;
SQL

shopt -s nullglob
migrations=(supabase/migrations/*.sql)
if (( ${#migrations[@]} == 0 )); then
  echo "No Supabase migration files were found." >&2
  exit 1
fi

for migration in "${migrations[@]}"; do
  printf 'Applying %s to disposable PostgreSQL...\n' "$migration"
  "${psql_cmd[@]}" --file "$migration"
done

"${psql_cmd[@]}" <<'SQL'
do $checks$
declare
  v_public_rls_count integer;
begin
  select count(*)
  into v_public_rls_count
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relkind = 'r'
    and c.relname = any (array[
      'profiles',
      'workspaces',
      'workspace_members',
      'opportunities',
      'saved_opportunities',
      'opportunity_activity',
      'opportunity_submissions'
    ])
    and c.relrowsecurity;

  if v_public_rls_count <> 7 then
    raise exception 'Expected RLS on all seven public Nextdoor Plus tables; found %.', v_public_rls_count;
  end if;

  if not exists (
    select 1
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'private'
      and c.relname = 'platform_admins'
      and c.relrowsecurity
  ) then
    raise exception 'The private platform administrator allowlist must have RLS enabled.';
  end if;

  if has_table_privilege('anon', 'public.profiles', 'SELECT') then
    raise exception 'The anon role must not read customer profiles.';
  end if;

  if has_table_privilege('authenticated', 'private.platform_admins', 'SELECT') then
    raise exception 'Authenticated browser users must not read the private administrator allowlist.';
  end if;

  if has_schema_privilege('anon', 'private', 'USAGE') then
    raise exception 'The private schema must not be exposed to anon.';
  end if;

  if not has_table_privilege('authenticated', 'public.opportunities', 'INSERT') then
    raise exception 'Authenticated platform admins need the RLS-gated opportunity insert grant.';
  end if;

  if not has_function_privilege('authenticated', 'public.save_opportunity_to_workspace(uuid,uuid)', 'EXECUTE') then
    raise exception 'Authenticated members need the atomic-save RPC execute grant.';
  end if;

  if has_function_privilege('anon', 'public.save_opportunity_to_workspace(uuid,uuid)', 'EXECUTE') then
    raise exception 'The atomic-save RPC must not be executable by anon.';
  end if;

  if (
    select p.prosecdef
    from pg_proc p
    where p.oid = 'public.review_opportunity_submission(uuid,text,text)'::regprocedure
  ) then
    raise exception 'The exposed review RPC must remain SECURITY INVOKER.';
  end if;

  if (
    select p.prosecdef
    from pg_proc p
    where p.oid = 'public.save_opportunity_to_workspace(uuid,uuid)'::regprocedure
  ) then
    raise exception 'The exposed atomic-save RPC must remain SECURITY INVOKER.';
  end if;

  if not (
    select p.prosecdef
    from pg_proc p
    where p.oid = 'private.is_workspace_member(uuid)'::regprocedure
  ) then
    raise exception 'The private membership helper must remain SECURITY DEFINER.';
  end if;

  if not has_function_privilege('authenticated', 'private.is_workspace_member(uuid)', 'EXECUTE') then
    raise exception 'Authenticated RLS policies need to execute the private membership helper.';
  end if;

  if has_function_privilege('anon', 'private.is_workspace_member(uuid)', 'EXECUTE') then
    raise exception 'The private membership helper must not be executable by anon.';
  end if;
end;
$checks$;
SQL

echo "Running two-user Nextdoor Plus RLS behavior checks..."
"${psql_cmd[@]}" --file scripts/verify-nextdoor-plus-rls-isolation.sql

echo "Nextdoor Plus migration replay and two-user RLS security checks passed."
