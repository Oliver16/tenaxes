-- Claim a revision exactly once. A failed insert rolls the deletion back.
create function public.d8_finish_draft(
  p_revision bigint, p_version text, p_user uuid, p_draft_hash text,
  p_session uuid, p_result_hash text, p_answers jsonb, p_scores jsonb
) returns boolean
language plpgsql security invoker set search_path = pg_catalog as $$
begin
  if num_nonnulls(p_user,p_draft_hash) <> 1 or num_nonnulls(p_user,p_result_hash) <> 1 then
    return false;
  end if;
  delete from public.d8_progress
    where revision = p_revision and version = p_version
      and (user_id = p_user or guest_hash = p_draft_hash);
  if not found then return false; end if;
  insert into public.d8_results(session_id,version,user_id,guest_hash,answers,scores)
    values (p_session,p_version,p_user,p_result_hash,p_answers,p_scores);
  return true;
end;
$$;
revoke all on function public.d8_finish_draft(bigint,text,uuid,text,uuid,text,jsonb,jsonb) from public, anon, authenticated;
grant execute on function public.d8_finish_draft(bigint,text,uuid,text,uuid,text,jsonb,jsonb) to service_role;
