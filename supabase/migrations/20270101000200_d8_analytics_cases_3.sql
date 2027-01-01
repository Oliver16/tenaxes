-- Count cases-3 drafts, results and shares under their own name.
--
-- Changes one function, d8_analytics_private.edition(jsonb), and nothing else:
-- no table, row, trigger, view or grant. It gains one line, for cases-3. Every
-- other marker gives the same answer as before, and the existing owner and
-- revoked privileges are kept by "create or replace".
--
-- Safe before the code ships: no row carries cases-3 until then. Apply it
-- before the first cases-3 draft is saved. Without it nothing fails, but those
-- drafts are filed as 'other' and do not appear under cases-3 in the
-- dashboard's engagement figures. Sharing counts already filed as 'other' stay
-- there, because they hold no link to a result.
create or replace function d8_analytics_private.edition(p_answers jsonb) returns text
language sql immutable set search_path = pg_catalog as $$
  select case coalesce(p_answers ->> '__wording', 'original')
    when 'original' then 'original' when 'cases-1' then 'cases-1'
    when 'cases-2' then 'cases-2' when 'cases-3' then 'cases-3' else 'other' end
$$;
