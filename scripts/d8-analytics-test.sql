-- Runs against a migrated database. All fixture writes roll back, even when
-- this block is run by itself. Use a database owner session.
do $$
declare
  guest_draft text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  guest_result text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  invite_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  replacement_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  result_id uuid := gen_random_uuid();
  synthetic_result_id uuid := gen_random_uuid();
  cascade_result_id uuid := gen_random_uuid();
  friend_user uuid := gen_random_uuid();
  test_user uuid := gen_random_uuid();
  draft_id uuid;
  draft_rev bigint;
  today date := timezone('UTC', statement_timestamp())::date;
  snapshot jsonb := '{"version":"08.9","key":"cases-2","bands":{}}';
  share_before record;
  share_after record;
  observed record;
  initial_session_count bigint;
  stock record;
begin
  select * into strict stock from public.d8_analytics_live;
  if has_table_privilege('authenticated', 'public.d8_analytics_live', 'SELECT')
    or has_table_privilege('anon', 'public.d8_analytics_sessions', 'SELECT')
    or has_table_privilege('authenticated', 'public.d8_analytics_sharing', 'SELECT')
    or not has_table_privilege('service_role', 'public.d8_analytics_sessions', 'SELECT')
    or has_table_privilege('service_role', 'public.d8_analytics_sessions', 'INSERT')
    or has_schema_privilege('service_role', 'd8_analytics_private', 'USAGE') then
    raise exception 'Unexpected analytics grants';
  end if;

  select count(*) into initial_session_count from public.d8_analytics_sessions;
  select coalesce(sum(invite_creations), 0) as creations,
         coalesce(sum(invite_revocations), 0) as revocations,
         coalesce(sum(friend_additions), 0) as additions into share_before
  from public.d8_analytics_sharing where day = today and edition = 'cases-2';

  insert into public.d8_progress (version, guest_hash, answers, updated_at)
  values ('08.9', guest_draft,
    '{"__wording":"cases-2","__carried":{"slots":["a"]},"a":"yes","b":"skip"}',
    statement_timestamp() - interval '30 seconds')
  returning analytics_id, revision into draft_id, draft_rev;
  update public.d8_progress
  set answers = '{"__wording":"cases-2","a":"no","b":"skip","c":"unsure"}'
  where revision = draft_rev returning revision into draft_rev;

  if not public.d8_finish_draft(draft_rev, '08.9', null, guest_draft, result_id, guest_result,
    '{"__wording":"cases-2","a":"no","b":"skip","c":"unsure"}', '{}') then
    raise exception 'Finish failed';
  end if;
  if public.d8_finish_draft(draft_rev, '08.9', null, guest_draft, gen_random_uuid(), guest_result, '{}', '{}') then
    raise exception 'A finished revision was reused';
  end if;
  select * into strict observed from public.d8_analytics_sessions where analytics_id = draft_id;
  if observed.completed_on is distinct from today or observed.discarded_on is not null
    or not observed.draft_observed or observed.active_seconds <> 30 or observed.max_answered <> 2
    or observed.carried_answers <> 0 or observed.skip_count <> 1 or observed.edit_count <> 1
    or (select count(*) from public.d8_analytics_sessions) <> initial_session_count + 1 then
    raise exception 'Unexpected combined draft and completion metrics';
  end if;

  insert into auth.users (id, raw_app_meta_data) values
    (friend_user, '{}'), (test_user, '{"d8_analytics_excluded":true}');
  insert into public.d8_genome_invites (session_id, token_hash, snapshot, expires_at)
  values (result_id, invite_token, snapshot, statement_timestamp() + interval '1 day');
  insert into public.d8_friends (user_id, token_hash, label) values (friend_user, invite_token, 'Fixture');
  insert into public.d8_friends (user_id, token_hash, label) values (friend_user, invite_token, 'Duplicate')
  on conflict (user_id, token_hash) do nothing;
  insert into public.d8_friends (user_id, token_hash, label) values (test_user, invite_token, 'Excluded');
  if not exists (select from public.d8_analytics_live where live = stock.live + 1 and friends = stock.friends + 1) then
    raise exception 'Live totals did not exclude the test account';
  end if;
  update public.d8_genome_invites set token_hash = replacement_token where session_id = result_id;
  delete from public.d8_genome_invites where session_id = result_id;

  insert into public.d8_progress (version, user_id, analytics_test, answers)
  values ('08.9', friend_user, true, '{"__wording":"cases-2"}') returning revision into draft_rev;
  if not public.d8_finish_draft(draft_rev, '08.9', friend_user, null, synthetic_result_id, null,
    '{"__wording":"cases-2"}', '{}') then
    raise exception 'The synthetic finish failed';
  end if;
  insert into public.d8_genome_invites (session_id, token_hash, snapshot, expires_at)
  values (synthetic_result_id, invite_token, snapshot, statement_timestamp() + interval '1 day');
  if not exists (select from public.d8_analytics_live where live = stock.live and friends = stock.friends) then
    raise exception 'Live totals counted revoked or synthetic invitations';
  end if;
  if (select count(*) from public.d8_analytics_sessions) <> initial_session_count + 1 then
    raise exception 'A flagged fixture entered the session cohort';
  end if;

  insert into public.d8_results (session_id, version, user_id, answers, scores)
  values (cascade_result_id, '08.9', friend_user, '{"__wording":"cases-2"}', '{}');
  insert into public.d8_genome_invites (session_id, token_hash, snapshot, expires_at)
  values (cascade_result_id, replacement_token, snapshot, statement_timestamp() + interval '1 day');
  delete from public.d8_results where session_id = cascade_result_id;
  select invite_creations as creations, invite_revocations as revocations, friend_additions as additions
    into strict share_after from public.d8_analytics_sharing where day = today and edition = 'cases-2';
  if share_after.creations <> share_before.creations + 3 or share_after.revocations <> share_before.revocations + 1
    or share_after.additions <> share_before.additions + 1 then
    raise exception 'Unexpected sharing totals';
  end if;

  update d8_analytics_private.sessions set last_activity_on = today - 90 where analytics_id = draft_id;
  if exists (select from public.d8_analytics_sessions where analytics_id = draft_id) then
    raise exception 'An expired session remained visible';
  end if;
  update d8_analytics_private.config set last_pruned_on = today - 1;
  perform d8_analytics_private.prune(today);
  if exists (select from d8_analytics_private.sessions where analytics_id = draft_id) then
    raise exception 'An expired session remained in storage';
  end if;

  raise exception using errcode = 'D8100', message = 'Roll back analytics test fixtures';
exception when sqlstate 'D8100' then
  raise notice 'D8 analytics regression checks passed';
end;
$$;
