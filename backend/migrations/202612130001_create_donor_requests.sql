-- Public donor applications. These are screening requests, not donor accounts.
create table if not exists public.donor_requests (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(btrim(full_name)) between 2 and 120),
  email text not null check (char_length(email) <= 254),
  phone text not null check (char_length(phone) between 7 and 30),
  date_of_birth date not null check (date_of_birth < current_date),
  gender text not null check (gender in ('female', 'male', 'non_binary', 'prefer_not_to_say')),
  blood_group text null check (blood_group is null or blood_group in ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
  city text not null check (char_length(btrim(city)) between 2 and 120),
  address text not null check (char_length(btrim(address)) between 5 and 500),
  medical_history text not null check (char_length(btrim(medical_history)) between 1 and 3000),
  previous_donation_history text not null check (previous_donation_history in ('yes', 'no')),
  previous_donation_details text null check (previous_donation_details is null or char_length(previous_donation_details) <= 1500),
  consent boolean not null check (consent is true),
  status text not null default 'Pending Staff Screening',
  created_at timestamptz not null default now()
);

create index if not exists donor_requests_status_created_at_idx
  on public.donor_requests (status, created_at desc);

create index if not exists donor_requests_email_idx
  on public.donor_requests (email);

alter table public.donor_requests enable row level security;

-- Application records contain health and contact details. Keep client roles out;
-- the backend inserts with its server-side service role key.
revoke all on table public.donor_requests from anon, authenticated;
grant select, insert on table public.donor_requests to service_role;
