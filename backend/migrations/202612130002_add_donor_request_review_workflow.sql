-- Extend the existing public.donor_requests table; do not create a second table.
alter table public.donor_requests
  add column if not exists screening_status text not null default 'pending',
  add column if not exists screening_comments text,
  add column if not exists screened_by uuid,
  add column if not exists screened_at timestamptz,
  add column if not exists forwarded_to_admin_at timestamptz,
  add column if not exists forwarded_by uuid,
  add column if not exists admin_decision text not null default 'pending',
  add column if not exists decision_comments text,
  add column if not exists decided_by uuid,
  add column if not exists decided_at timestamptz;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'donor_requests_screening_status_check') then
    alter table public.donor_requests
      add constraint donor_requests_screening_status_check
      check (screening_status in ('pending', 'passed', 'failed'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'donor_requests_admin_decision_check') then
    alter table public.donor_requests
      add constraint donor_requests_admin_decision_check
      check (admin_decision in ('pending', 'approved', 'rejected'));
  end if;
end;
$$;

alter table public.donor_requests enable row level security;
revoke all on table public.donor_requests from public, anon, authenticated;
grant select, insert, update on table public.donor_requests to service_role;

-- Public visitors may submit a request, but cannot read or update any request.
-- Only application-input columns are insertable, and RLS requires initial workflow state.
grant insert (
  id, full_name, email, phone, date_of_birth, gender, blood_group,
  city, address, medical_history, previous_donation_history,
  previous_donation_details, consent
) on table public.donor_requests to anon;

drop policy if exists donor_requests_public_submit on public.donor_requests;
create policy donor_requests_public_submit
  on public.donor_requests for insert to anon
  with check (
    consent is true
    and status = 'Pending Staff Screening'
    and screening_status = 'pending'
    and screening_comments is null
    and screened_by is null
    and screened_at is null
    and forwarded_to_admin_at is null
    and forwarded_by is null
    and admin_decision = 'pending'
    and decision_comments is null
    and decided_by is null
    and decided_at is null
  );

-- Authenticated reads and writes are limited to staff/admin; the trigger below
-- distinguishes the allowed staff and Admin transitions by the caller's JWT.
grant select on table public.donor_requests to authenticated;
grant update (
  screening_status, screening_comments, screened_by, screened_at,
  forwarded_to_admin_at, forwarded_by, admin_decision, decision_comments,
  decided_by, decided_at, status
) on table public.donor_requests to authenticated;

drop policy if exists donor_requests_staff_admin_read on public.donor_requests;
create policy donor_requests_staff_admin_read
  on public.donor_requests for select to authenticated
  using (exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role in ('staff', 'admin')
  ));

drop policy if exists donor_requests_staff_admin_update on public.donor_requests;
create policy donor_requests_staff_admin_update
  on public.donor_requests for update to authenticated
  using (exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role in ('staff', 'admin')
  ))
  with check (exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role in ('staff', 'admin')
  ));

-- Workflow writes use the verified user's JWT (not the service-role client),
-- so auth.uid() is the database request actor. Bind audit IDs to that subject,
-- then check the subject's role in profiles. RLS remains enabled throughout.
create or replace function public.enforce_donor_request_review_workflow()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_role text;
  actor_id uuid := auth.uid();
  expected_status text;
begin
  if new.screening_status is distinct from old.screening_status
     or new.screening_comments is distinct from old.screening_comments
     or new.screened_by is distinct from old.screened_by
     or new.screened_at is distinct from old.screened_at then
    if new.screening_status not in ('passed', 'failed')
       or new.screened_by is null
       or actor_id is null
       or new.screened_by is distinct from actor_id
       or new.screened_at is null
      or new.status is distinct from (
  case new.screening_status
    when 'passed' then 'Staff Screening Passed'
    when 'failed' then 'Staff Screening Failed'
    else null
  end
)
       or length(btrim(coalesce(new.screening_comments, ''))) = 0 then
      raise exception 'A completed staff screening result and comments are required';
    end if;
    select role into actor_role from profiles where id = new.screened_by;
    if actor_role is distinct from 'staff' then
      raise exception 'Only staff may record screening results';
    end if;
    if old.forwarded_to_admin_at is not null then
      raise exception 'Screening cannot change after forwarding to Admin';
    end if;
  end if;

  if new.forwarded_to_admin_at is distinct from old.forwarded_to_admin_at
     or new.forwarded_by is distinct from old.forwarded_by then
    if old.forwarded_to_admin_at is not null
       or new.forwarded_to_admin_at is null
       or new.forwarded_by is null
       or actor_id is null
       or new.forwarded_by is distinct from actor_id
       or old.screening_status <> 'passed'
       or old.screened_at is null
       or new.screening_status <> 'passed'
       or new.admin_decision <> 'pending' then
      raise exception 'Only passed applications may be forwarded once';
    end if;
    select role into actor_role from profiles where id = actor_id;
    if actor_role is distinct from 'staff' then
      raise exception 'A staff screening is required before forwarding';
    end if;
  end if;

  if new.admin_decision is distinct from old.admin_decision
     or new.decision_comments is distinct from old.decision_comments
     or new.decided_by is distinct from old.decided_by
     or new.decided_at is distinct from old.decided_at then
    if old.admin_decision <> 'pending'
       or new.admin_decision not in ('approved', 'rejected')
       or new.forwarded_to_admin_at is null
       or old.forwarded_to_admin_at is null
       or old.screening_status <> 'passed'
       or new.screening_status <> 'passed'
       or new.decided_by is null
       or actor_id is null
       or new.decided_by is distinct from actor_id
       or new.decided_at is null then
      raise exception 'A final decision requires a passed, forwarded application';
    end if;
    select role into actor_role from profiles where id = actor_id;
    if actor_role is distinct from 'admin' then
      raise exception 'Only Admin may make a final application decision';
    end if;
   if new.status is distinct from (
  case new.admin_decision
    when 'approved' then 'Approved'
    when 'rejected' then 'Rejected'
    else null
  end
) then
      raise exception 'Application status must match the Admin decision';
    end if;
  end if;

  if new.status is distinct from old.status then
    if new.admin_decision is distinct from old.admin_decision then
      expected_status := case new.admin_decision
        when 'approved' then 'Approved'
        when 'rejected' then 'Rejected'
        else null
      end;
    elsif new.forwarded_to_admin_at is distinct from old.forwarded_to_admin_at then
      expected_status := 'Pending Admin Decision';
    elsif new.screening_status is distinct from old.screening_status
       or new.screening_comments is distinct from old.screening_comments then
      expected_status := case new.screening_status
        when 'passed' then 'Staff Screening Passed'
        when 'failed' then 'Staff Screening Failed'
        else null
      end;
    else
      raise exception 'Application status can only change with a valid workflow transition';
    end if;
    if new.status is distinct from expected_status then
      raise exception 'Application status does not match the workflow transition';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists donor_request_review_workflow_guard on public.donor_requests;
create trigger donor_request_review_workflow_guard
  before update on public.donor_requests
  for each row execute function public.enforce_donor_request_review_workflow();

-- User-facing clients must not promote themselves by editing profiles.role.
create or replace function public.prevent_client_profile_role_change()
returns trigger
language plpgsql
set search_path = public, auth
as $$
begin
  if new.role is distinct from old.role
     and auth.role() in ('anon', 'authenticated') then
    raise exception 'Profile roles can only be changed by a trusted administrator';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_block_client_role_change on public.profiles;
create trigger profiles_block_client_role_change
  before update of role on public.profiles
  for each row execute function public.prevent_client_profile_role_change();

create or replace function public.prevent_client_privileged_profile_insert()
returns trigger
language plpgsql
set search_path = public, auth
as $$
begin
  -- Supabase Auth may create the profile during signup without an authenticated
  -- user JWT. Restrict inserts made under a real authenticated-user JWT only.
  if auth.role() = 'authenticated'
     and auth.uid() is not null
     and (new.id is distinct from auth.uid() or new.role is distinct from 'donor') then
    raise exception 'Client-created profiles must belong to the caller and use the donor role';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_block_client_privileged_insert on public.profiles;
create trigger profiles_block_client_privileged_insert
  before insert on public.profiles
  for each row execute function public.prevent_client_privileged_profile_insert();

revoke all on function public.enforce_donor_request_review_workflow() from public, anon, authenticated;
revoke all on function public.prevent_client_profile_role_change() from public, anon, authenticated;
revoke all on function public.prevent_client_privileged_profile_insert() from public, anon, authenticated;
