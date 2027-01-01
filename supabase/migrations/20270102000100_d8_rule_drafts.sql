-- Drafts of question and rule changes for the unreleased edition, written on /admin.
--
-- Nothing that serves a survey or scores one reads this table. An approved
-- draft is exported and applied to the repository by hand
-- (scripts/cases-3/apply_drafts.py), so a row here cannot change a live survey.
--
-- Access is the same as for survey_editions and the other admin tables: row
-- level security with no policy, and rights for the service role alone. The
-- server checks for an administrator before it uses that role. Rows cannot be
-- deleted, so the list stays a record of what was asked for and decided.
begin;

create table public.d8_rule_drafts (
  id uuid primary key default gen_random_uuid(),
  edition text not null check (edition not in ('original', 'cases-1', 'cases-2')),
  kind text not null check (kind in ('question', 'belief')),
  -- The question's ID, or the belief's ID with its profile.
  item text not null check (length(item) between 1 and 200),
  profile text check (length(profile) between 1 and 64),
  -- The text as it stood when the draft was written, and as it would become.
  base jsonb not null check (jsonb_typeof(base) = 'object'),
  value jsonb not null check (jsonb_typeof(value) = 'object'),
  note text not null check (length(btrim(note)) between 1 and 2000),
  -- For a question: may answers given to the earlier wording stand?
  old_answers text check (old_answers in ('keep', 'ask_again')),
  status text not null default 'draft' check (status in ('draft', 'approved', 'applied', 'rejected')),
  author uuid references auth.users(id) on delete set null,
  author_email text,
  decided_by uuid references auth.users(id) on delete set null,
  decided_email text,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Changes on every write, so a stale window cannot overwrite a newer one.
  token uuid not null default gen_random_uuid(),
  constraint d8_rule_draft_item check ((kind = 'belief') = (profile is not null) and (kind = 'question') = (old_answers is not null))
);
-- One open draft for each question and belief.
create unique index d8_rule_drafts_open on public.d8_rule_drafts (edition, kind, coalesce(profile, ''), item)
  where status in ('draft', 'approved');
create index d8_rule_drafts_recent on public.d8_rule_drafts (updated_at desc);

create function public.d8_guard_rule_draft() returns trigger
language plpgsql security invoker set search_path = pg_catalog as $$
begin
  if (new.id, new.edition, new.kind, new.item, new.profile, new.created_at)
      is distinct from (old.id, old.edition, old.kind, old.item, old.profile, old.created_at) then
    raise exception 'A draft cannot be moved to another question or belief';
  end if;
  if new.status <> old.status and (old.status || ' ' || new.status) not in
      ('draft approved', 'draft rejected', 'approved draft', 'approved rejected', 'approved applied', 'rejected draft') then
    raise exception 'A draft cannot go from % to %', old.status, new.status;
  end if;
  -- Approval covers one text. Changing the text puts the draft back to "draft".
  -- Foreign keys may still clear an account that was deleted.
  if new.status <> 'draft' and (new.base, new.value, new.note, new.old_answers)
      is distinct from (old.base, old.value, old.note, old.old_answers) then
    raise exception 'Only an open draft can be edited';
  end if;
  new.updated_at := now();
  new.token := gen_random_uuid();
  return new;
end;
$$;
create trigger d8_guard_rule_draft before update on public.d8_rule_drafts
  for each row execute function public.d8_guard_rule_draft();

alter table public.d8_rule_drafts enable row level security;
revoke all on public.d8_rule_drafts from public, anon, authenticated, service_role;
revoke all on function public.d8_guard_rule_draft() from public, anon, authenticated, service_role;
grant select, insert, update on public.d8_rule_drafts to service_role;

commit;
notify pgrst, 'reload schema';
