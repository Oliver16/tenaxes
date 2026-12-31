-- D8 stores named slots and multiple choices. Keep earlier surveys untouched.
begin;

create table public.d8_results (
  session_id uuid primary key,
  version text not null check (length(version) between 1 and 64),
  user_id uuid references auth.users(id) on delete cascade,
  guest_hash text check (guest_hash ~ '^[a-f0-9]{64}$'),
  answers jsonb not null check (jsonb_typeof(answers) = 'object'),
  scores jsonb not null check (jsonb_typeof(scores) = 'object'),
  created_at timestamptz not null default now(),
  constraint d8_result_owner check (num_nonnulls(user_id, guest_hash) = 1)
);
create index d8_results_history on public.d8_results (user_id, created_at desc)
  where user_id is not null;

-- A fresh revision after every write also prevents a delayed update from
-- matching a newly created draft after an older draft was deleted.
create sequence public.d8_progress_revision maxvalue 9007199254740991;
create table public.d8_progress (
  revision bigint primary key default nextval('public.d8_progress_revision'),
  version text not null check (length(version) between 1 and 64),
  user_id uuid references auth.users(id) on delete cascade,
  guest_hash text check (guest_hash ~ '^[a-f0-9]{64}$'),
  answers jsonb not null check (jsonb_typeof(answers) = 'object'),
  updated_at timestamptz not null default now(),
  constraint d8_progress_owner check (num_nonnulls(user_id, guest_hash) = 1),
  unique (version,user_id),
  unique (version,guest_hash)
);
alter sequence public.d8_progress_revision owned by public.d8_progress.revision;

create function public.d8_revision_on_update() returns trigger
language plpgsql security invoker set search_path = pg_catalog as $$
begin
  new.revision := nextval('public.d8_progress_revision');
  new.updated_at := now();
  return new;
end;
$$;
create trigger d8_update_progress before update on public.d8_progress
  for each row execute function public.d8_revision_on_update();

-- Authorization is checked by server code. Even a valid account cannot
-- bypass it using the public Supabase API.
alter table public.d8_results enable row level security;
alter table public.d8_progress enable row level security;
revoke all on public.d8_results, public.d8_progress from public, anon, authenticated, service_role;
revoke all on sequence public.d8_progress_revision from public, anon, authenticated, service_role;
revoke all on function public.d8_revision_on_update() from public, anon, authenticated;
grant select, insert on public.d8_results to service_role;
grant select, insert, delete on public.d8_progress to service_role;
grant update (answers) on public.d8_progress to service_role;
grant usage on sequence public.d8_progress_revision to service_role;

commit;
