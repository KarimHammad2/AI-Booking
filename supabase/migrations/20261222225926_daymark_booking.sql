-- Daymark booking lifecycle: leads, intents, bookings and occupancy.

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  email text not null,
  email_normalized text not null,
  name text not null,
  phone text not null default '',
  first_source public.booking_source not null,
  stage public.lead_stage not null default 'New',
  service_interest text,
  enquiry text,
  note text,
  created_at timestamptz not null default now(),
  last_activity_at timestamptz not null default now(),
  unique (workspace_id, email_normalized),
  unique (workspace_id, id)
);

create table public.lead_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  lead_id uuid not null,
  kind text not null,
  body text not null default '',
  created_at timestamptz not null default now(),
  foreign key (workspace_id, lead_id) references public.leads (workspace_id, id) on delete cascade
);

create table public.booking_intents (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  service_id uuid not null,
  resource_id uuid not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  timezone text not null,
  local_date date not null,
  local_time time not null,
  contact_name text,
  contact_email text,
  contact_phone text,
  channel public.booking_source not null,
  transport text not null,
  session_id text not null,
  schedule_revision bigint not null,
  status public.intent_status not null default 'pending_approval',
  approval_token_hash text not null unique,
  status_token_hash text not null unique,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique (workspace_id, id),
  foreign key (workspace_id, service_id) references public.services (workspace_id, id),
  foreign key (workspace_id, resource_id) references public.resources (workspace_id, id),
  check (ends_at > starts_at)
);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  resource_id uuid not null,
  service_id uuid not null,
  lead_id uuid not null,
  intent_id uuid unique,
  public_reference text not null,
  contact_name text not null,
  contact_email text not null,
  contact_phone text not null default '',
  service_name text not null,
  duration_minutes integer not null,
  location text not null default '',
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  timezone text not null,
  local_date date not null,
  local_time time not null,
  source public.booking_source not null,
  transport text not null,
  verified_client_id text,
  status public.booking_status not null default 'confirmed',
  version integer not null default 1,
  note text,
  receipt_token_hash text not null unique,
  calendar_state text not null default 'not_required',
  crm_state text not null default 'not_required',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  cancelled_at timestamptz,
  unique (workspace_id, public_reference),
  unique (workspace_id, id),
  foreign key (workspace_id, resource_id) references public.resources (workspace_id, id),
  foreign key (workspace_id, service_id) references public.services (workspace_id, id),
  foreign key (workspace_id, lead_id) references public.leads (workspace_id, id),
  check (ends_at > starts_at)
);

create table public.occupancy (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  resource_id uuid not null,
  booking_id uuid not null,
  buffered_range tstzrange not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  foreign key (workspace_id, booking_id) references public.bookings (workspace_id, id) on delete cascade,
  foreign key (workspace_id, resource_id) references public.resources (workspace_id, id)
);

alter table public.occupancy
  add constraint occupancy_no_overlap
  exclude using gist (
    workspace_id with =,
    resource_id with =,
    buffered_range with &&
  ) where (active);

create table public.booking_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  booking_id uuid not null,
  kind text not null,
  detail text not null default '',
  created_at timestamptz not null default now(),
  foreign key (workspace_id, booking_id) references public.bookings (workspace_id, id) on delete cascade
);

create table public.idempotency_keys (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  actor_key text not null,
  operation text not null,
  idempotency_key text not null,
  fingerprint text not null,
  result jsonb not null,
  created_at timestamptz not null default now(),
  unique (workspace_id, actor_key, operation, idempotency_key)
);

create index leads_workspace_created_idx on public.leads (workspace_id, created_at desc);
create index leads_workspace_stage_idx on public.leads (workspace_id, stage);
create index bookings_workspace_start_idx on public.bookings (workspace_id, starts_at);
create index bookings_workspace_created_idx on public.bookings (workspace_id, created_at desc);
create index bookings_workspace_status_idx on public.bookings (workspace_id, status, local_date);
create index intents_expiry_idx on public.booking_intents (expires_at) where status in ('draft', 'pending_approval');
create index occupancy_booking_idx on public.occupancy (booking_id);

create trigger bookings_touch before update on public.bookings
for each row execute function private.touch_updated_at();
