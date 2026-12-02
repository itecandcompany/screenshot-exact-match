-- Restore the published-opportunity read policy in the clean migration chain.
-- The live Supabase catalog already contains this exact policy, but the tracked
-- historical migration sources did not recreate it during disposable replay.

drop policy if exists opportunities_select_published on public.opportunities;

create policy opportunities_select_published
on public.opportunities
for select
to authenticated
using (
  status = 'open'
  and published_at is not null
);
