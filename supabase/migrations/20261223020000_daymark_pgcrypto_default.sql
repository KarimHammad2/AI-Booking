-- Hosted Postgres keeps pgcrypto in the extensions schema. Qualify the widget
-- installation default and remove the temporary public compatibility wrapper.

alter table public.widget_settings
  alter column public_installation_id set default encode(extensions.gen_random_bytes(16), 'hex');

drop function if exists public.gen_random_bytes(integer);
