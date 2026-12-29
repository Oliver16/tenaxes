create table public.survey_editions (
  edition integer primary key check (edition > 0),
  name text not null check (length(btrim(name)) between 1 and 100),
  content jsonb not null check (jsonb_typeof(content)='object'),
  token uuid not null default gen_random_uuid(),
  edited_by uuid,
  updated_at timestamptz not null default now(),
  published_at timestamptz
);
alter table public.survey_editions enable row level security;
revoke all on public.survey_editions from public, anon, authenticated, service_role;
grant select,insert,update on public.survey_editions to service_role;
create unique index survey_editions_one_draft on public.survey_editions ((true)) where published_at is null;
create function public.lock_survey_edition() returns trigger language plpgsql set search_path='' as $$
begin
  if old.published_at is not null or old.edition<>new.edition then
    raise exception 'Published editions are immutable';
  end if;
  new.updated_at:=now();
  new.token:=gen_random_uuid();
  return new;
end;
$$;
revoke all on function public.lock_survey_edition() from public,anon,authenticated;
create trigger protect_survey_edition before update on public.survey_editions for each row execute function public.lock_survey_edition();
-- The empty marker references the frozen launch definition. Later editions store the full question set.
insert into public.survey_editions(edition,name,content,published_at) values (1,'Original survey','{}',now());
alter table public.polyaxis_v3_reports add column bank_edition integer not null default 1 references public.survey_editions(edition);
create index reports_by_edition on public.polyaxis_v3_reports(bank_edition,created_at desc,id);
notify pgrst,'reload schema';
