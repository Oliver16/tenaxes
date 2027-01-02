-- Private companion reports. No writes to survey results or invite snapshots.
create table public.d8_deep_dives (
 session_id uuid primary key references public.d8_results(session_id) on delete cascade,
 revision integer not null default 0 check (revision between 0 and 8),
 history jsonb not null default '[]'::jsonb check (jsonb_typeof(history) = 'array' and jsonb_array_length(history) = revision),
 lease uuid, lease_until timestamptz,
 budget_day date, attempts integer not null default 0
);
create table public.d8_dive_budget(day date primary key, attempts integer not null);
alter table public.d8_deep_dives enable row level security;
alter table public.d8_dive_budget enable row level security;
revoke all on public.d8_deep_dives, public.d8_dive_budget from public, anon, authenticated, service_role;
grant select,insert,update on public.d8_deep_dives,public.d8_dive_budget to service_role;

create function public.d8_reserve_dive(p_id uuid,p_revision integer,p_lease uuid,p_generation uuid default null)
returns text language plpgsql security invoker set search_path = pg_catalog as $$
declare
 d date := timezone('UTC',now())::date;
 r public.d8_deep_dives;
begin
 insert into public.d8_deep_dives(session_id) values(p_id) on conflict do nothing;
 select * into strict r from public.d8_deep_dives where session_id=p_id for update;
 if r.revision <> p_revision or (r.history -> -1 ->> 'generation') is distinct from p_generation::text then return 'stale'; end if;
 if r.lease_until > now() then return 'busy'; end if;
 if r.revision >= 8 or (r.budget_day=d and r.attempts>=10) then return 'limit'; end if;
 insert into public.d8_dive_budget as b values(d,1)
 on conflict(day) do update set attempts=b.attempts+1 where b.attempts<50;
 if not found then return 'limit'; end if;
 update public.d8_deep_dives set lease=p_lease,lease_until=now()+interval '150 seconds',
 attempts=case when budget_day=d then attempts+1 else 1 end,budget_day=d where session_id=p_id;
 return 'ok';
end;
$$;
revoke all on function public.d8_reserve_dive(uuid,integer,uuid,uuid) from public,anon,authenticated;
grant execute on function public.d8_reserve_dive(uuid,integer,uuid,uuid) to service_role;
