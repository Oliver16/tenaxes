-- Only opaque references. Invite validity is checked on every read.
create table public.d8_friends (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 token_hash text not null check(token_hash ~ '^[a-f0-9]{64}$'),
 label text not null check(char_length(trim(label)) between 1 and 48),
 created_at timestamptz not null default now(),
 unique(user_id,token_hash)
);
alter table public.d8_friends enable row level security;
revoke all on public.d8_friends from public, anon, authenticated, service_role;
grant select, insert, delete on public.d8_friends to service_role;
grant update(label) on public.d8_friends to service_role;
