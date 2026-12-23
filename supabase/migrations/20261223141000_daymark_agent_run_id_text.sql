-- Agent run identifiers are opaque strings, not only UUIDs.

alter table public.booking_intents
  alter column agent_run_id type text using agent_run_id::text;

alter table public.bookings
  alter column agent_run_id type text using agent_run_id::text;
