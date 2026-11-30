-- Membership helpers prevent recursive workspace/workspace_members RLS checks.
-- They are SECURITY DEFINER only for these narrowly scoped boolean lookups,
-- use an empty search_path, schema-qualify every relation, and are executable
-- by authenticated users only.

create schema if not exists private;

create or replace function private.is_workspace_member(_workspace_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
    from public.workspace_members wm
    where wm.workspace_id = _workspace_id
      and wm.user_id = (select auth.uid())
  );
$function$;

create or replace function private.is_workspace_owner(_workspace_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
    from public.workspaces w
    where w.id = _workspace_id
      and w.owner_id = (select auth.uid())
  );
$function$;

revoke all on schema private from public, anon;
grant usage on schema private to authenticated;
revoke all on function private.is_workspace_member(uuid) from public, anon;
revoke all on function private.is_workspace_owner(uuid) from public, anon;
grant execute on function private.is_workspace_member(uuid) to authenticated;
grant execute on function private.is_workspace_owner(uuid) to authenticated;

drop policy if exists "Workspace members can read their workspaces" on public.workspaces;
create policy "Workspace members can read their workspaces"
on public.workspaces for select to authenticated
using (
  owner_id = (select auth.uid())
  or (select private.is_workspace_member(id))
);

drop policy if exists "Workspace members can read memberships" on public.workspace_members;
create policy "Workspace members can read memberships"
on public.workspace_members for select to authenticated
using (
  user_id = (select auth.uid())
  or (select private.is_workspace_owner(workspace_id))
);

drop policy if exists "Workspace owners can add members" on public.workspace_members;
create policy "Workspace owners can add members"
on public.workspace_members for insert to authenticated
with check (
  user_id = (select auth.uid())
  and (select private.is_workspace_owner(workspace_id))
);

drop policy if exists "Workspace owners can remove members" on public.workspace_members;
create policy "Workspace owners can remove members"
on public.workspace_members for delete to authenticated
using (
  user_id = (select auth.uid())
  or (select private.is_workspace_owner(workspace_id))
);

drop policy if exists "Workspace members can read saved opportunities" on public.saved_opportunities;
create policy "Workspace members can read saved opportunities"
on public.saved_opportunities for select to authenticated
using ((select private.is_workspace_member(workspace_id)));

drop policy if exists "Workspace members can save opportunities" on public.saved_opportunities;
create policy "Workspace members can save opportunities"
on public.saved_opportunities for insert to authenticated
with check (
  saved_by = (select auth.uid())
  and (select private.is_workspace_member(workspace_id))
  and exists (
    select 1 from public.opportunities o
    where o.id = saved_opportunities.opportunity_id
      and o.status = 'open'
      and o.published_at is not null
  )
);

drop policy if exists "Workspace members can remove saved opportunities" on public.saved_opportunities;
create policy "Workspace members can remove saved opportunities"
on public.saved_opportunities for delete to authenticated
using (
  saved_by = (select auth.uid())
  and (select private.is_workspace_member(workspace_id))
);

drop policy if exists "Workspace members can read opportunity activity" on public.opportunity_activity;
create policy "Workspace members can read opportunity activity"
on public.opportunity_activity for select to authenticated
using ((select private.is_workspace_member(workspace_id)));

drop policy if exists "Workspace members can add opportunity activity" on public.opportunity_activity;
create policy "Workspace members can add opportunity activity"
on public.opportunity_activity for insert to authenticated
with check (
  actor_id = (select auth.uid())
  and (select private.is_workspace_member(workspace_id))
);
