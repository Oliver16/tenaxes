do $$
declare
 sid uuid := gen_random_uuid();
 first_token uuid := gen_random_uuid();
begin
 if has_table_privilege('authenticated','public.d8_deep_dives','select') or
    has_function_privilege('anon','public.d8_reserve_dive(uuid,integer,uuid,uuid)','execute') then raise exception 'Unexpected grants'; end if;
 insert into public.d8_results(session_id,version,answers,scores,guest_hash,analytics_test)
 values(sid,'08.9','{}','{}',repeat('d',64),true);
 if public.d8_reserve_dive(sid,0,first_token)<>'ok' then raise exception 'reserve'; end if;
 if public.d8_reserve_dive(sid,0,gen_random_uuid())<>'busy' then raise exception 'double reserve'; end if;
 update public.d8_deep_dives set revision=1,history='[{}]',lease=null,lease_until=null
 where session_id=sid and lease=first_token;
 if public.d8_reserve_dive(sid,0,gen_random_uuid())<>'stale' then raise exception 'stale write'; end if;
 if public.d8_reserve_dive(sid,1,gen_random_uuid(),gen_random_uuid())<>'stale' then raise exception 'wrong generation'; end if;
 update public.d8_deep_dives set attempts=10 where session_id=sid;
 if public.d8_reserve_dive(sid,1,gen_random_uuid())<>'limit' then raise exception 'budget'; end if;
 if not exists(select from public.d8_results where session_id=sid and answers='{}' and scores='{}') then raise exception 'survey mutated'; end if;
 delete from public.d8_results where session_id=sid;
 if exists(select from public.d8_deep_dives where session_id=sid) then raise exception 'orphan'; end if;
 raise exception using errcode='D8200',message='rollback test';
exception when sqlstate 'D8200' then raise notice 'Deep Dive regression passed';
end;
$$;
