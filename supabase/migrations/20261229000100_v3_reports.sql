create table public.polyaxis_v3_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  browser_hash text,
  created_at timestamptz not null default now(),
  revision text not null,
  wording text not null,
  payload jsonb not null,
  snapshot jsonb not null,
  constraint v3_one_owner check ((user_id is null) <> (browser_hash is null)),
  constraint v3_payload_shape check (jsonb_typeof(payload)='object' and jsonb_typeof(snapshot)='object')
);
alter table public.polyaxis_v3_reports enable row level security;
revoke all on public.polyaxis_v3_reports from public, anon, authenticated;
grant select, insert, update, delete on public.polyaxis_v3_reports to service_role;
create index polyaxis_v3_owner_history on public.polyaxis_v3_reports (user_id, created_at desc);
create index polyaxis_v3_browser_history on public.polyaxis_v3_reports (browser_hash, created_at desc) where browser_hash is not null;
