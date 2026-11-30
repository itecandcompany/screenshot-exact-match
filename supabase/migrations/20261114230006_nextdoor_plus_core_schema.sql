-- Reconstructed baseline for the existing Nextdoor Plus Supabase schema.
-- Source: read-only PostgreSQL catalog inspection of project tptxzsynpiiewxmketob
-- on 30 November 2026. The remote migration ledger already records this version
-- as applied; this file restores the missing source needed for clean bootstrap.
-- No production DDL is performed by adding this repository file.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  business_name text,
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete restrict,
  name text not null,
  country text not null default 'Tanzania',
  market text not null default 'Tanzania',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.workspace_members (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member'
    check (role in ('owner', 'admin', 'member')),
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

create table if not exists public.opportunities (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  description text not null default '',
  country text not null default 'Tanzania',
  region text,
  city text,
  channel text,
  opportunity_type text,
  eligibility text,
  deadline timestamptz,
  source_url text not null,
  source_name text,
  source_evidence text,
  verified_at timestamptz,
  published_at timestamptz,
  status text not null default 'open'
    check (status in ('open', 'closed', 'expired', 'draft')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.saved_opportunities (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  saved_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (workspace_id, opportunity_id)
);

create table if not exists public.opportunity_activity (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  actor_id uuid not null references auth.users(id) on delete restrict,
  event_type text not null
    check (event_type in ('saved', 'status_changed', 'note_added', 'follow_up_set', 'dismissed')),
  note text,
  old_status text,
  new_status text,
  created_at timestamptz not null default now()
);

-- Indexes present in the original core schema. Later foreign-key lookup indexes
-- are introduced by 20261117070109_nextdoor_plus_query_indexes.sql.
create index if not exists opportunities_country_status_idx
  on public.opportunities (country, status);
create index if not exists opportunities_deadline_idx
  on public.opportunities (deadline);
create index if not exists workspace_members_user_id_idx
  on public.workspace_members (user_id);
create index if not exists saved_opportunities_workspace_idx
  on public.saved_opportunities (workspace_id, created_at desc);
create index if not exists opportunity_activity_workspace_idx
  on public.opportunity_activity (workspace_id, created_at desc);
