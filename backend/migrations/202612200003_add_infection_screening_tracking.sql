-- Record lab-reported infection screening for each donor response/donation attempt.
alter table public.donor_request_responses
  add column if not exists infection_screening jsonb not null default '{}'::jsonb,
  add column if not exists infection_screening_status text not null default 'pending',
  add column if not exists infection_screened_by uuid,
  add column if not exists infection_screened_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'donor_request_responses_infection_screening_status_check'
  ) then
    alter table public.donor_request_responses
      add constraint donor_request_responses_infection_screening_status_check
      check (infection_screening_status in ('pending', 'cleared', 'hold'));
  end if;
end;
$$;
