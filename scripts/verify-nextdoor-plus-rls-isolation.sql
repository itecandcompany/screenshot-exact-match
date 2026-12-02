-- Exercise the real row-level policies with two synthetic Auth users.
-- All fixtures are inserted into this disposable PostgreSQL database and rolled
-- back at the end. This script must never be pointed at the live Supabase project.

begin;

insert into auth.users (id, email, email_confirmed_at) values
  ('11111111-1111-4111-8111-111111111111', 'member-a@example.test', now()),
  ('22222222-2222-4222-8222-222222222222', 'admin-b@example.test', now());

insert into public.workspaces (id, owner_id, name, country, market) values
  ('33333333-3333-4333-8333-333333333333', '11111111-1111-4111-8111-111111111111', 'Workspace A', 'Tanzania', 'Tanzania'),
  ('44444444-4444-4444-8444-444444444444', '22222222-2222-4222-8222-222222222222', 'Workspace B', 'Tanzania', 'Tanzania');

insert into public.workspace_members (workspace_id, user_id, role) values
  ('33333333-3333-4333-8333-333333333333', '11111111-1111-4111-8111-111111111111', 'owner'),
  ('44444444-4444-4444-8444-444444444444', '22222222-2222-4222-8222-222222222222', 'owner');

insert into public.opportunities (
  id, title, slug, description, country, source_url, source_name,
  source_evidence, verified_at, published_at, status
) values
  (
    '55555555-5555-4555-8555-555555555555',
    'Published test opportunity',
    'published-test-opportunity',
    'A published record used only by the disposable RLS test.',
    'Tanzania',
    'https://example.test/opportunities/published',
    'Example Test Source',
    'Synthetic source evidence for isolated database policy testing.',
    now(), now(), 'open'
  ),
  (
    '66666666-6666-4666-8666-666666666666',
    'Draft test opportunity',
    'draft-test-opportunity',
    'A draft record that must never appear in the customer feed.',
    'Tanzania',
    'https://example.test/opportunities/draft',
    'Example Test Source',
    'Synthetic draft evidence for isolated database policy testing.',
    null, null, 'draft'
  );

insert into public.saved_opportunities (id, workspace_id, opportunity_id, saved_by) values
  (
    '88888888-8888-4888-8888-888888888888',
    '44444444-4444-4444-8444-444444444444',
    '55555555-5555-4555-8555-555555555555',
    '22222222-2222-4222-8222-222222222222'
  );

insert into public.opportunity_activity (
  id, workspace_id, opportunity_id, actor_id, event_type, note
) values (
  '99999999-9999-4999-8999-999999999999',
  '44444444-4444-4444-8444-444444444444',
  '55555555-5555-4555-8555-555555555555',
  '22222222-2222-4222-8222-222222222222',
  'saved',
  'Synthetic activity for Workspace B'
);

insert into public.opportunity_submissions (
  id, submitted_by, title, description, country, source_url, source_evidence
) values
  (
    '77777777-7777-4777-8777-777777777777',
    '11111111-1111-4111-8111-111111111111',
    'Member A source suggestion',
    'A synthetic submission owned by member A.',
    'Tanzania',
    'https://example.test/submissions/member-a',
    'Synthetic evidence with more than twenty characters.'
  ),
  (
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    '22222222-2222-4222-8222-222222222222',
    'Member B source suggestion',
    'A synthetic submission owned by member B.',
    'Tanzania',
    'https://example.test/submissions/member-b',
    'Synthetic evidence with more than twenty characters.'
  );

-- In the isolated test only, user B is the provisioned platform admin.
insert into private.platform_admins (user_id)
values ('22222222-2222-4222-8222-222222222222');

set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);

do $rls_assertions$
declare
  v_workspace_a constant uuid := '33333333-3333-4333-8333-333333333333';
  v_workspace_b constant uuid := '44444444-4444-4444-8444-444444444444';
  v_opportunity_open constant uuid := '55555555-5555-4555-8555-555555555555';
  v_opportunity_draft constant uuid := '66666666-6666-4666-8666-666666666666';
  v_submission_a constant uuid := '77777777-7777-4777-8777-777777777777';
  v_user_a constant uuid := '11111111-1111-4111-8111-111111111111';
  v_user_b constant uuid := '22222222-2222-4222-8222-222222222222';
  v_result jsonb;
  v_blocked boolean;
  v_rows bigint;
begin
  if current_user <> 'authenticated' then
    raise exception 'RLS behavior assertions must run as the authenticated role.';
  end if;

  -- Member A can see only their workspace, its membership, and their own
  -- submission. Platform-admin status does not grant workspace membership.
  if (select count(*) from public.workspaces) <> 1
     or not exists (select 1 from public.workspaces where id = v_workspace_a) then
    raise exception 'Member A can see a workspace outside their membership.';
  end if;

  if exists (select 1 from public.workspace_members where workspace_id = v_workspace_b) then
    raise exception 'Member A can see Workspace B memberships.';
  end if;

  if exists (select 1 from public.saved_opportunities where workspace_id = v_workspace_b) then
    raise exception 'Member A can see Workspace B saved opportunities.';
  end if;

  if exists (select 1 from public.opportunity_activity where workspace_id = v_workspace_b) then
    raise exception 'Member A can see Workspace B activity.';
  end if;

  if (select count(*) from public.opportunity_submissions) <> 1
     or exists (
       select 1 from public.opportunity_submissions
       where submitted_by = v_user_b
     ) then
    raise exception 'Member A can see another member''s private submission.';
  end if;

  if (select count(*) from public.opportunities) <> 1
     or not exists (select 1 from public.opportunities where id = v_opportunity_open) then
    raise exception 'The customer feed exposed a draft or hidden opportunity.';
  end if;

  -- The atomic save RPC must create one shortlist row and one activity event,
  -- and a retry must remain idempotent.
  v_result := public.save_opportunity_to_workspace(v_workspace_a, v_opportunity_open);
  if coalesce((v_result ->> 'saved')::boolean, false) is not true then
    raise exception 'A workspace member could not save a published opportunity.';
  end if;

  v_result := public.save_opportunity_to_workspace(v_workspace_a, v_opportunity_open);
  if coalesce((v_result ->> 'saved')::boolean, false) is not true then
    raise exception 'An idempotent save retry did not return a saved result.';
  end if;

  if (
    select count(*) from public.saved_opportunities
    where workspace_id = v_workspace_a and opportunity_id = v_opportunity_open
  ) <> 1 then
    raise exception 'Repeated saves created duplicate shortlist rows.';
  end if;

  if (
    select count(*) from public.opportunity_activity
    where workspace_id = v_workspace_a
      and opportunity_id = v_opportunity_open
      and event_type = 'saved'
      and actor_id = v_user_a
  ) <> 1 then
    raise exception 'Atomic save did not create exactly one matching activity event.';
  end if;

  -- Cross-workspace and unpublished saves must be rejected by the database.
  v_blocked := false;
  begin
    perform public.save_opportunity_to_workspace(v_workspace_b, v_opportunity_open);
  exception when sqlstate '42501' then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'Member A saved an opportunity into Workspace B.';
  end if;

  v_blocked := false;
  begin
    perform public.save_opportunity_to_workspace(v_workspace_a, v_opportunity_draft);
  exception when sqlstate '22023' then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'A draft opportunity was accepted by the save RPC.';
  end if;

  v_blocked := false;
  begin
    insert into public.saved_opportunities (workspace_id, opportunity_id, saved_by)
    values (v_workspace_b, v_opportunity_draft, v_user_a);
  exception when sqlstate '42501' then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'Direct cross-workspace shortlist insertion bypassed RLS.';
  end if;

  v_blocked := false;
  begin
    insert into public.opportunity_activity (
      workspace_id, opportunity_id, actor_id, event_type, note
    ) values (
      v_workspace_b, v_opportunity_open, v_user_a, 'note_added', 'Unauthorized cross-workspace event'
    );
  exception when sqlstate '42501' then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'Direct cross-workspace activity insertion bypassed RLS.';
  end if;

  -- A normal member cannot use the administrator review RPC.
  v_blocked := false;
  begin
    perform public.review_opportunity_submission(v_submission_a, 'rejected', 'Should be denied');
  exception when sqlstate '42501' then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'A non-admin member reviewed an opportunity submission.';
  end if;

  -- Switch the simulated JWT subject to user B. User B is an administrator
  -- and a member of Workspace B, but still must not read Workspace A data.
  perform set_config('request.jwt.claim.sub', v_user_b::text, true);

  if (select count(*) from public.workspaces) <> 1
     or not exists (select 1 from public.workspaces where id = v_workspace_b)
     or exists (select 1 from public.workspaces where id = v_workspace_a) then
    raise exception 'Workspace B member/admin can access another workspace.';
  end if;

  if exists (select 1 from public.saved_opportunities where workspace_id = v_workspace_a)
     or exists (select 1 from public.opportunity_activity where workspace_id = v_workspace_a) then
    raise exception 'Platform-admin status incorrectly grants customer workspace data access.';
  end if;

  if (select count(*) from public.opportunity_submissions) <> 2 then
    raise exception 'A platform administrator cannot review the complete submission queue.';
  end if;

  -- The administrator can approve a source-backed member suggestion through
  -- the SECURITY INVOKER RPC and its RLS-gated insert/update policies.
  v_result := public.review_opportunity_submission(v_submission_a, 'approved', 'Verified in isolated test');
  if v_result ->> 'status' <> 'approved' or nullif(v_result ->> 'opportunity_id', '') is null then
    raise exception 'The platform administrator could not approve a valid submission.';
  end if;

  if not exists (
    select 1 from public.opportunity_submissions
    where id = v_submission_a
      and status = 'approved'
      and reviewed_by = v_user_b
      and published_opportunity_id = (v_result ->> 'opportunity_id')::uuid
  ) then
    raise exception 'The submission review result was not persisted consistently.';
  end if;

  if not exists (
    select 1 from public.opportunities
    where id = (v_result ->> 'opportunity_id')::uuid
      and status = 'open'
      and published_at is not null
      and verified_at is not null
  ) then
    raise exception 'Approved submission did not publish a verified open opportunity.';
  end if;
end;
$rls_assertions$;

reset role;
rollback;

\echo 'Two-user Nextdoor Plus RLS isolation, atomic-save and admin-review behavior passed.'
