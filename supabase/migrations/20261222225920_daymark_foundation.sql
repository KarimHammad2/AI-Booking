-- Daymark foundation: identity, catalogue, schedule and widget.

create extension if not exists btree_gist with schema extensions;
create extension if not exists pgcrypto with schema extensions;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create type public.membership_role as enum ('owner', 'staff');
create type public.booking_source as enum ('Website', 'AI agent', 'Manual');
create type public.booking_status as enum ('pending_calendar', 'confirmed', 'cancelled', 'failed', 'processing');
create type public.lead_stage as enum ('New', 'Follow-up', 'Contacted', 'Booked');
create type public.meeting_type as enum ('In person', 'By phone');
create type public.override_kind as enum ('closed', 'morning', 'custom');
create type public.intent_status as enum ('draft', 'pending_approval', 'consumed', 'expired', 'cancelled');
create type public.connection_provider as enum ('google', 'gohighlevel');
create type public.connection_status as enum ('disconnected', 'needs_connection', 'connected', 'error', 'revoked');
create type public.job_status as enum ('queued', 'leased', 'succeeded', 'failed', 'cancelled', 'needs_review');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  location text not null default '',
  city text not null default '',
  kind text not null default 'studio' check (kind in ('nursery', 'studio')),
  contact_email text not null default '',
  contact_phone text not null default '',
  timezone text not null default 'Europe/London',
  time_format text not null default '24 hours' check (time_format in ('24 hours', '12 hours')),
  active boolean not null default true,
  logo_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint workspaces_slug_format check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  constraint workspaces_slug_reserved check (slug not in ('willow-nursery', 'book', 'embed', 'api', 'mcp', 'dashboard'))
);

create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.membership_role not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  unique (workspace_id, user_id)
);

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  email text not null,
  role public.membership_role not null default 'staff',
  token_hash text not null unique,
  invited_by uuid not null references public.profiles (id),
  expires_at timestamptz not null,
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.resources (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null default 'Main calendar',
  capacity integer not null default 1 check (capacity = 1),
  is_default boolean not null default true,
  created_at timestamptz not null default now(),
  unique (workspace_id, id)
);

create unique index resources_one_default on public.resources (workspace_id) where is_default;

create table public.services (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  resource_id uuid not null,
  name text not null,
  duration_minutes integer not null check (duration_minutes between 5 and 480),
  description text not null default '',
  colour text not null default '#279271',
  location text not null default '',
  meeting_type public.meeting_type not null default 'In person',
  active boolean not null default true,
  archived_at timestamptz,
  channel_website boolean not null default true,
  channel_ai boolean not null default true,
  channel_staff boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, id),
  foreign key (workspace_id, resource_id) references public.resources (workspace_id, id)
);

create table public.schedule_settings (
  workspace_id uuid primary key references public.workspaces (id) on delete cascade,
  slot_step_minutes integer not null default 30 check (slot_step_minutes in (5, 10, 15, 20, 30, 60)),
  notice_minutes integer not null default 30 check (notice_minutes >= 0),
  horizon_days integer not null default 60 check (horizon_days between 1 and 365),
  buffer_minutes integer not null default 0 check (buffer_minutes >= 0),
  avoid_calendar_conflicts boolean not null default false,
  revision bigint not null default 1,
  updated_at timestamptz not null default now()
);

create table public.weekly_hours (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6),
  start_local time not null,
  end_local time not null,
  check (end_local > start_local),
  unique (workspace_id, weekday, start_local)
);

create table public.weekly_breaks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  weekday smallint check (weekday between 0 and 6),
  start_local time not null,
  end_local time not null,
  check (end_local > start_local)
);

create table public.date_overrides (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  on_date date not null,
  kind public.override_kind not null,
  start_local time,
  end_local time,
  note text not null default '',
  unique (workspace_id, on_date),
  check (
    (kind = 'closed' and start_local is null and end_local is null)
    or (kind <> 'closed' and start_local is not null and end_local is not null and end_local > start_local)
  )
);

create table public.time_blocks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  resource_id uuid not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  note text not null default '',
  check (ends_at > starts_at),
  foreign key (workspace_id, resource_id) references public.resources (workspace_id, id)
);

create table public.widget_settings (
  workspace_id uuid primary key references public.workspaces (id) on delete cascade,
  heading text not null default 'Book an appointment',
  button_label text not null default 'Continue',
  accent text not null default '#096550',
  show_service_details boolean not null default true,
  show_branding boolean not null default true,
  allowed_origins text[] not null default '{}',
  public_installation_id text not null unique default encode(gen_random_bytes(16), 'hex'),
  published boolean not null default false,
  updated_at timestamptz not null default now()
);

create index memberships_user_idx on public.memberships (user_id) where revoked_at is null;
create index services_workspace_idx on public.services (workspace_id) where archived_at is null;
create index weekly_hours_workspace_idx on public.weekly_hours (workspace_id, weekday);
create index date_overrides_workspace_idx on public.date_overrides (workspace_id, on_date);
create index time_blocks_range_idx on public.time_blocks (workspace_id, resource_id, starts_at, ends_at);

create or replace function private.touch_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_touch before update on public.profiles
for each row execute function private.touch_updated_at();
create trigger workspaces_touch before update on public.workspaces
for each row execute function private.touch_updated_at();
create trigger services_touch before update on public.services
for each row execute function private.touch_updated_at();

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function private.handle_new_user();
