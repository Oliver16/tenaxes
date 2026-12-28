-- NULL identifies submissions made before explicit skip tracking.
alter table public.survey_responses add column if not exists skipped_ids integer[];
