create table public.support_inbox (
 id uuid primary key default gen_random_uuid(),
 created_at timestamptz not null default now(),
 email text not null check(char_length(email) between 3 and 254),
 message text not null check(char_length(message) between 5 and 3000),
 throttle text not null unique
);
alter table public.support_inbox enable row level security;
revoke all on public.support_inbox from public, anon, authenticated;
grant select, insert, delete on public.support_inbox to service_role;
