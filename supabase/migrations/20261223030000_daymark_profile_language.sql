-- Persist the signed-in user's display language.

alter table public.profiles
  add column if not exists display_language text not null default 'English (UK)';

alter table public.profiles
  drop constraint if exists profiles_display_language_check;

alter table public.profiles
  add constraint profiles_display_language_check
  check (display_language in ('English (UK)'));
