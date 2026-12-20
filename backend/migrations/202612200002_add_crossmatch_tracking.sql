-- Record the blood-bank cross-match result for a specific donor response.
-- Cross-match is between the recipient sample and the donor blood unit.
alter table public.donor_request_responses
  add column if not exists crossmatch_status text not null default 'pending',
  add column if not exists crossmatch_tested_by uuid,
  add column if not exists crossmatch_tested_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'donor_request_responses_crossmatch_status_check'
  ) then
    alter table public.donor_request_responses
      add constraint donor_request_responses_crossmatch_status_check
      check (crossmatch_status in ('pending', 'compatible', 'incompatible'));
  end if;
end;
$$;
