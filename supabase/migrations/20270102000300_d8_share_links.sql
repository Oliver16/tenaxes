-- Links a person makes to one of their results. Any number for each result, with no end date unless they set one.
-- 'results' opens a read-only copy of the result page. 'compare' carries the positions alone.
-- The link's secret is never stored: the server works it out again from the row's id. Earlier links stay in
-- d8_genome_invites, unchanged, until they end.
create table public.d8_share_links (
  id uuid primary key,
  session_id uuid not null references public.d8_results(session_id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[a-f0-9]{64}$'),
  kind text not null check (kind in ('results','compare')),
  name text check (char_length(trim(name)) between 1 and 48),
  for_posts boolean not null default false,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);
create index d8_share_links_session on public.d8_share_links (session_id);
-- One link stands behind a person's posts, so two quick taps cannot make two.
create unique index d8_share_links_posts on public.d8_share_links (session_id) where for_posts;
alter table public.d8_share_links enable row level security;
revoke all on public.d8_share_links from public, anon, authenticated, service_role;
grant select, insert, delete on public.d8_share_links to service_role;
grant update (expires_at) on public.d8_share_links to service_role;

-- Count these links with the earlier ones. Only the lookup for a saved friend changes.
create or replace function d8_analytics_private.capture_sharing() returns trigger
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
    select session_id into source_result from (
      select session_id, token_hash, expires_at from public.d8_genome_invites
      union all
      select session_id, token_hash, expires_at from public.d8_share_links
    ) links
    where token_hash = new.token_hash and (expires_at is null or expires_at > statement_timestamp());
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
revoke all on function d8_analytics_private.capture_sharing() from public, anon, authenticated, service_role;

create trigger d8_analytics_capture_link after insert or delete on public.d8_share_links
for each row execute function d8_analytics_private.capture_sharing();

create or replace view public.d8_analytics_live with (security_barrier = true) as
with live as (
  select i.token_hash
  from (
    select session_id, token_hash, expires_at from public.d8_genome_invites
    union all
    select session_id, token_hash, expires_at from public.d8_share_links
  ) i
  join public.d8_results r using (session_id)
  left join auth.users u on u.id = r.user_id
  where (i.expires_at is null or i.expires_at > statement_timestamp()) and not r.analytics_test
    and (u.raw_app_meta_data -> 'd8_analytics_excluded') is distinct from 'true'::jsonb
)
select (select count(*) from live) as live,
       (select count(*) from public.d8_friends f
        join live using (token_hash)
        join auth.users u on u.id = f.user_id
        where (u.raw_app_meta_data -> 'd8_analytics_excluded') is distinct from 'true'::jsonb) as friends;
revoke all on public.d8_analytics_live from public, anon, authenticated, service_role;
grant select on public.d8_analytics_live to service_role;
