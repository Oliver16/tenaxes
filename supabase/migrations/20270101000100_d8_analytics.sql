-- Roll out with the D8 storage tables and finish RPC already installed.
-- Private storage uses day-level dates and a random draft ID. Public readers
-- see only these fixed projections via the service role.
create schema d8_analytics_private;
revoke all on schema d8_analytics_private from public, anon, authenticated, service_role;

create table d8_analytics_private.config (
  singleton boolean primary key default true check (singleton),
  installed_on date not null,
  last_pruned_on date not null
);
insert into d8_analytics_private.config (installed_on, last_pruned_on)
select timezone('UTC', statement_timestamp())::date, timezone('UTC', statement_timestamp())::date;

create table d8_analytics_private.sessions (
  analytics_id uuid primary key,
  edition text not null,
  started_on date not null,
  last_activity_on date not null,
  completed_on date,
  discarded_on date,
  draft_observed boolean not null,
  max_answered integer not null default 0,
  carried_answers integer not null default 0,
  skip_count integer not null default 0,
  active_seconds integer not null default 0,
  break_count integer not null default 0,
  edit_count integer not null default 0
);
create index on d8_analytics_private.sessions (last_activity_on);
create index on d8_analytics_private.sessions (started_on, analytics_id);

create table d8_analytics_private.sharing (
  day date not null,
  edition text not null,
  invite_creations integer not null default 0,
  invite_revocations integer not null default 0,
  friend_additions integer not null default 0,
  primary key (day, edition)
);

alter table d8_analytics_private.config enable row level security;
alter table d8_analytics_private.sessions enable row level security;
alter table d8_analytics_private.sharing enable row level security;
revoke all on all tables in schema d8_analytics_private from public, anon, authenticated, service_role;

create view public.d8_analytics_config with (security_barrier = true) as
select installed_on, 90 as retention_days from d8_analytics_private.config;

create view public.d8_analytics_sessions with (security_barrier = true) as
select analytics_id, edition, started_on, last_activity_on, completed_on, discarded_on,
       draft_observed, max_answered, carried_answers, skip_count,
       (active_seconds / 15) * 15 as active_seconds, break_count, edit_count
from d8_analytics_private.sessions
where last_activity_on >= timezone('UTC', statement_timestamp())::date - 89;

create view public.d8_analytics_sharing with (security_barrier = true) as
select day, edition, invite_creations, invite_revocations, friend_additions
from d8_analytics_private.sharing
where day >= timezone('UTC', statement_timestamp())::date - 89;

revoke all on public.d8_analytics_config, public.d8_analytics_sessions, public.d8_analytics_sharing
  from public, anon, authenticated, service_role;
grant select on public.d8_analytics_config, public.d8_analytics_sessions, public.d8_analytics_sharing
  to service_role;

-- Set the default separately to avoid rewriting existing progress rows.
-- Rows present at rollout receive their ID on the next update.
alter table public.d8_progress add column analytics_id uuid,
  add column analytics_test boolean not null default false;
alter table public.d8_progress alter column analytics_id set default gen_random_uuid();
alter table public.d8_results add column analytics_test boolean not null default false;

-- Only trusted fixture writers can set these flags. Test accounts may instead
-- be marked using the auth Admin API's app_metadata.d8_analytics_excluded flag.
create function d8_analytics_private.excluded(p_user uuid) returns boolean
language sql stable set search_path = pg_catalog as $$
  select coalesce((select raw_app_meta_data -> 'd8_analytics_excluded' = 'true'::jsonb
    from auth.users where id = p_user), false)
$$;

-- Apply the same exclusion to dashboard breakdowns and session events.
create function d8_analytics_private.mark_fixture() returns trigger
language plpgsql security definer set search_path = pg_catalog as $$
begin
  if new.user_id is not null and d8_analytics_private.excluded(new.user_id) then
    new.analytics_test := true;
  end if;
  return new;
exception when others then
  raise warning 'D8 test marker unavailable (%)', sqlstate;
  return new;
end;
$$;
create trigger d8_mark_result_fixture before insert or update of user_id on public.d8_results
for each row execute function d8_analytics_private.mark_fixture();
create trigger d8_mark_progress_fixture before insert or update of user_id on public.d8_progress
for each row execute function d8_analytics_private.mark_fixture();

create function d8_analytics_private.edition(p_answers jsonb) returns text
language sql immutable set search_path = pg_catalog as $$
  select case coalesce(p_answers ->> '__wording', 'original')
    when 'original' then 'original' when 'cases-1' then 'cases-1'
    when 'cases-2' then 'cases-2' else 'other' end
$$;

create function d8_analytics_private.totals(p_answers jsonb, p_prior jsonb,
  out answered integer, out carried integer, out skipped integer, out edits integer)
language sql immutable set search_path = pg_catalog as $$
  select
    count(*) filter (where current_answer.value is not null and current_answer.value <> '"skip"'::jsonb)::integer,
    count(*) filter (where current_answer.value is not null and current_answer.value <> '"skip"'::jsonb
      and (p_answers #> '{__carried,slots}') ? slot.key)::integer,
    count(*) filter (where current_answer.value = '"skip"'::jsonb)::integer,
    count(*) filter (where prior.value is not null and prior.value is distinct from current_answer.value)::integer
  from jsonb_each(p_answers) as current_answer
  full join jsonb_each(p_prior) as prior using (key)
  cross join lateral (select coalesce(current_answer.key, prior.key) as key) as slot
  where left(slot.key, 2) <> '__'
$$;

create function d8_analytics_private.prune(p_day date) returns void
language plpgsql set search_path = pg_catalog as $$
begin
  update d8_analytics_private.config set last_pruned_on = p_day
  where last_pruned_on < p_day;
  if found then
    delete from d8_analytics_private.sessions where last_activity_on < p_day - 89;
    delete from d8_analytics_private.sharing where day < p_day - 89;
  end if;
end;
$$;

create function d8_analytics_private.assign_progress_id() returns trigger
language plpgsql set search_path = pg_catalog as $$
begin
  if tg_op = 'INSERT' then
    new.analytics_id := gen_random_uuid();
  else
    new.analytics_id := coalesce(old.analytics_id, gen_random_uuid());
  end if;
  return new;
end;
$$;

create trigger d8_analytics_assign_progress_id before insert or update on public.d8_progress
for each row execute function d8_analytics_private.assign_progress_id();

create function d8_analytics_private.capture_progress() returns trigger
language plpgsql security definer set search_path = pg_catalog as $$
declare
  event_day date := timezone('UTC', statement_timestamp())::date;
  gap integer := 0;
  prior jsonb := '{}'::jsonb;
  counts record;
begin
  if tg_op = 'DELETE' then
    if not old.analytics_test and not d8_analytics_private.excluded(old.user_id) then
      update d8_analytics_private.sessions set discarded_on = event_day
      where analytics_id = old.analytics_id and completed_on is null
        and last_activity_on >= event_day - 89;
    end if;
    return null;
  end if;
  if new.analytics_test or d8_analytics_private.excluded(new.user_id) then return null; end if;
  if tg_op = 'UPDATE' then
    if new.answers = old.answers then return null; end if;
    prior := old.answers;
    gap := least(300, greatest(0, extract(epoch from statement_timestamp() - old.updated_at)))::integer;
  end if;

  perform d8_analytics_private.prune(event_day);
  select * into counts from d8_analytics_private.totals(new.answers, prior);
  insert into d8_analytics_private.sessions
    (analytics_id, edition, started_on, last_activity_on, draft_observed, max_answered, carried_answers, skip_count, edit_count)
  values (new.analytics_id, d8_analytics_private.edition(new.answers), event_day, event_day, true,
          counts.answered, counts.carried, counts.skipped, counts.edits)
  on conflict (analytics_id) do update set
    last_activity_on = excluded.last_activity_on,
    max_answered = greatest(sessions.max_answered, excluded.max_answered),
    carried_answers = excluded.carried_answers,
    skip_count = excluded.skip_count,
    active_seconds = sessions.active_seconds + case when gap < 300 then gap else 0 end,
    break_count = sessions.break_count + (gap >= 300)::integer,
    edit_count = sessions.edit_count + excluded.edit_count;
  return null;
exception when others then
  raise warning 'D8 analytics progress capture failed (%)', sqlstate;
  return null;
end;
$$;

create trigger d8_analytics_capture_progress after insert or update or delete on public.d8_progress
for each row execute function d8_analytics_private.capture_progress();

-- Preserve the finish signature, authorization and atomic delete/insert. A
-- transaction-local handoff supplies the existing random ID and exclusion flag
-- to the result triggers. Bind it to the exact inserted result to avoid bleed.
create or replace function public.d8_finish_draft(
  p_revision bigint, p_version text, p_user uuid, p_draft_hash text,
  p_session uuid, p_result_hash text, p_answers jsonb, p_scores jsonb
) returns boolean
language plpgsql security invoker set search_path = pg_catalog as $$
declare
  finished_draft public.d8_progress%rowtype;
  old_context text := current_setting('d8.analytics_finish', true);
begin
  if num_nonnulls(p_user,p_draft_hash) <> 1 or num_nonnulls(p_user,p_result_hash) <> 1 then
    return false;
  end if;
  delete from public.d8_progress
    where revision = p_revision and version = p_version
      and (user_id = p_user or guest_hash = p_draft_hash)
    returning * into finished_draft;
  if not found then return false; end if;
  perform set_config('d8.analytics_finish', jsonb_build_object(
    'result', p_session, 'draft', finished_draft.analytics_id,
    'updated_at', finished_draft.updated_at
  )::text, true);
  insert into public.d8_results(session_id,version,user_id,guest_hash,answers,scores,analytics_test)
    values (p_session,p_version,p_user,p_result_hash,p_answers,p_scores,finished_draft.analytics_test);
  perform set_config('d8.analytics_finish', coalesce(old_context, ''), true);
  return true;
end;
$$;

create function d8_analytics_private.capture_result() returns trigger
language plpgsql security definer set search_path = pg_catalog as $$
declare
  handoff jsonb := nullif(current_setting('d8.analytics_finish', true), '')::jsonb;
  event_day date := timezone('UTC', statement_timestamp())::date;
  draft_id uuid;
  gap integer := 0;
  counts record;
begin
  if new.analytics_test or d8_analytics_private.excluded(new.user_id) then return null; end if;
  if handoff ->> 'result' = new.session_id::text then
    draft_id := (handoff ->> 'draft')::uuid;
    gap := least(300, greatest(0, extract(epoch from statement_timestamp() - (handoff ->> 'updated_at')::timestamptz)))::integer;
  end if;

  perform d8_analytics_private.prune(event_day);
  select * into counts from d8_analytics_private.totals(new.answers, '{}'::jsonb);
  insert into d8_analytics_private.sessions
    (analytics_id, edition, started_on, last_activity_on, completed_on, draft_observed, max_answered, carried_answers, skip_count)
  values (coalesce(draft_id, gen_random_uuid()), d8_analytics_private.edition(new.answers), event_day,
          event_day, event_day, false, counts.answered, counts.carried, counts.skipped)
  on conflict (analytics_id) do update set
    edition = excluded.edition,
    last_activity_on = excluded.last_activity_on,
    completed_on = excluded.completed_on,
    discarded_on = null,
    max_answered = greatest(sessions.max_answered, excluded.max_answered),
    carried_answers = excluded.carried_answers,
    skip_count = excluded.skip_count,
    active_seconds = sessions.active_seconds + case when gap < 300 then gap else 0 end,
    break_count = sessions.break_count + (gap >= 300)::integer;
  return null;
exception when others then
  raise warning 'D8 analytics completion capture failed (%)', sqlstate;
  return null;
end;
$$;

create trigger d8_analytics_capture_result after insert on public.d8_results
for each row execute function d8_analytics_private.capture_result();

create function d8_analytics_private.capture_sharing() returns trigger
language plpgsql security definer set search_path = pg_catalog as $$
declare
  event_day date := timezone('UTC', statement_timestamp())::date;
  source_result uuid;
  source_edition text;
  creations integer := 0;
  revocations integer := 0;
  additions integer := 0;
begin
  if tg_table_name = 'd8_friends' then
    if d8_analytics_private.excluded(new.user_id) then return null; end if;
    select session_id into source_result from public.d8_genome_invites
    where token_hash = new.token_hash and expires_at > statement_timestamp();
    additions := 1;
  elsif tg_op = 'DELETE' then
    if old.expires_at <= statement_timestamp() then return null; end if;
    source_result := old.session_id;
    revocations := 1;
  else
    if tg_op = 'UPDATE' and new.token_hash = old.token_hash then return null; end if;
    if new.expires_at <= statement_timestamp() then return null; end if;
    source_result := new.session_id;
    creations := 1;
  end if;

  -- An invite deleted by a result cascade has no remaining source result.
  select d8_analytics_private.edition(answers) into source_edition from public.d8_results
  where session_id = source_result and not analytics_test and not d8_analytics_private.excluded(user_id);
  if not found then return null; end if;

  perform d8_analytics_private.prune(event_day);
  insert into d8_analytics_private.sharing
    (day, edition, invite_creations, invite_revocations, friend_additions)
  values (event_day, source_edition, creations, revocations, additions)
  on conflict (day, edition) do update set
    invite_creations = sharing.invite_creations + excluded.invite_creations,
    invite_revocations = sharing.invite_revocations + excluded.invite_revocations,
    friend_additions = sharing.friend_additions + excluded.friend_additions;
  return null;
exception when others then
  raise warning 'D8 analytics sharing capture failed (%)', sqlstate;
  return null;
end;
$$;

create trigger d8_analytics_capture_invite after insert or update or delete on public.d8_genome_invites
for each row execute function d8_analytics_private.capture_sharing();
create trigger d8_analytics_capture_friend after insert on public.d8_friends
for each row execute function d8_analytics_private.capture_sharing();

revoke all on all functions in schema d8_analytics_private from public, anon, authenticated, service_role;

-- Purge on the first tracked write each UTC day. Also run in quiet databases
-- when Supabase Cron has already been enabled in the project.
do $$
begin
  if to_regprocedure('cron.schedule(text,text,text)') is not null then
    perform cron.schedule('d8-analytics-retention', '22 3 * * *',
      'select d8_analytics_private.prune(timezone(''UTC'', statement_timestamp())::date)');
  end if;
end;
$$;

-- Count usable relationships only. A revoked or expired token may still have
-- a pending removal notice in d8_friends. Keep identities inside the view.
create view public.d8_analytics_live with (security_barrier = true) as
with live as (
  select i.token_hash
  from public.d8_genome_invites i
  join public.d8_results r using (session_id)
  left join auth.users u on u.id = r.user_id
  where i.expires_at > statement_timestamp() and not r.analytics_test
    and (u.raw_app_meta_data -> 'd8_analytics_excluded') is distinct from 'true'::jsonb
)
select (select count(*) from live) as live,
       (select count(*) from public.d8_friends f
        join live using (token_hash)
        join auth.users u on u.id = f.user_id
        where (u.raw_app_meta_data -> 'd8_analytics_excluded') is distinct from 'true'::jsonb) as friends;
revoke all on public.d8_analytics_live from public, anon, authenticated, service_role;
grant select on public.d8_analytics_live to service_role;
