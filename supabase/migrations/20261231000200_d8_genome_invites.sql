-- A new invite replaces the previous one. Revocation deletes only the projection.
create table public.d8_genome_invites (
  session_id uuid primary key references public.d8_results(session_id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[a-f0-9]{64}$'),
  snapshot jsonb not null check (jsonb_typeof(snapshot)='object' and
    snapshot ?& array['version','key','bands'] and
    snapshot - array['version','key','bands'] = '{}'::jsonb and
    jsonb_typeof(snapshot->'bands')='object'),
  expires_at timestamptz not null
);
alter table public.d8_genome_invites enable row level security;
revoke all on public.d8_genome_invites from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.d8_genome_invites to service_role;
