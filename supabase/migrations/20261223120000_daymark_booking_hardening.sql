-- Enum additions must commit before later migrations use the new values.

alter type public.booking_source add value if not exists 'Unknown';
alter type public.booking_status add value if not exists 'completed';
alter type public.booking_status add value if not exists 'no_show';
alter type public.intent_status add value if not exists 'declined';
