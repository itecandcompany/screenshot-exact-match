-- Initial authenticated access policies for the Nextdoor Plus core schema.
-- The helper-backed membership policies are tightened in the next migration and
-- then replaced with the final hardened policy names in 20261114231147.

alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.opportunities enable row level security;
alter table public.saved_opportunities enable row level security;
alter table public.opportunity_activity enable row level security;

create policy "Profiles are readable by their owner"
on public.profiles for select to authenticated
using (id = (select auth.uid()));

create policy "Users can create their own profile"
on public.profiles for insert to authenticated
with check (id = (select auth.uid()));

create policy "Users can update their own profile"
on public.profiles for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

create policy "Users can create owned workspaces"
on public.workspaces for insert to authenticated
with check (owner_id = (select auth.uid()));

-- The initial policy is owner-only. The next migration expands this to verified
-- workspace members through SECURITY DEFINER helpers outside the exposed schema.
create policy "Workspace members can read their workspaces"
on public.workspaces for select to authenticated
using (owner_id = (select auth.uid()));

create policy "Workspace owners can update workspaces"
on public.workspaces for update to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));

create policy "Workspace members can read memberships"
on public.workspace_members for select to authenticated
using (
  user_id = (select auth.uid())
  or exists (
    select 1 from public.workspaces w
    where w.id = workspace_members.workspace_id
      and w.owner_id = (select auth.uid())
  )
);

create policy "Workspace owners can add members"
on public.workspace_members for insert to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.workspaces w
    where w.id = workspace_members.workspace_id
      and w.owner_id = (select auth.uid())
  )
);

create policy "Workspace owners can remove members"
on public.workspace_members for delete to authenticated
using (
  user_id = (select auth.uid())
  or exists (
    select 1 from public.workspaces w
    where w.id = workspace_members.workspace_id
      and w.owner_id = (select auth.uid())
  )
);

create policy "Authenticated users can browse published opportunities"
on public.opportunities for select to authenticated
using (status = 'open' and published_at is not null);

create policy "Workspace members can read saved opportunities"
on public.saved_opportunities for select to authenticated
using (
  exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = saved_opportunities.workspace_id
      and wm.user_id = (select auth.uid())
  )
);

create policy "Workspace members can save opportunities"
on public.saved_opportunities for insert to authenticated
with check (
  saved_by = (select auth.uid())
  and exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = saved_opportunities.workspace_id
      and wm.user_id = (select auth.uid())
  )
  and exists (
    select 1 from public.opportunities o
    where o.id = saved_opportunities.opportunity_id
      and o.status = 'open'
      and o.published_at is not null
  )
);

create policy "Workspace members can remove saved opportunities"
on public.saved_opportunities for delete to authenticated
using (
  saved_by = (select auth.uid())
  and exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = saved_opportunities.workspace_id
      and wm.user_id = (select auth.uid())
  )
);

create policy "Workspace members can read opportunity activity"
on public.opportunity_activity for select to authenticated
using (
  exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = opportunity_activity.workspace_id
      and wm.user_id = (select auth.uid())
  )
);

create policy "Workspace members can add opportunity activity"
on public.opportunity_activity for insert to authenticated
with check (
  actor_id = (select auth.uid())
  and exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = opportunity_activity.workspace_id
      and wm.user_id = (select auth.uid())
  )
);
