-- Store the recipient time slot selected by a donor when accepting a request.
alter table public.donor_request_responses
  add column if not exists selected_time_slot text;
