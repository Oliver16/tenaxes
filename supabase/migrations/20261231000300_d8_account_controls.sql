-- Only the server may attach an existing guest record or delete an owned result.
begin;
grant update (user_id, guest_hash) on public.d8_progress, public.d8_results to service_role;
grant delete on public.d8_results to service_role;
commit;
