-- Daymark connections, outbox, activity and rate limits.

create table public.connections (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  provider public.connection_provider not null,
  status public.connection_status not null default 'disconnected',
  account_label text,
  google_calendar_id text,
  google_calendar_summary text,
  conflict_calendar_ids text[] not null default '{}',
  ghl_location_id text,
  ghl_location_name text,
  ghl_calendar_id text,
  ghl_calendar_name text,
  last_sync_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, provider),
  unique (workspace_id, id)
);

create table private.provider_credentials (
  connection_id uuid primary key references public.connections (id) on delete cascade,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  ciphertext text not null,
  expires_at timestamptz,
  updated_at timestamptz not null default now()
);

create table public.oauth_states (
  state text primary key,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  provider public.connection_provider not null,
  code_verifier text not null,
  redirect_to text not null,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.provider_mappings (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  connection_id uuid not null,
  entity_type text not null,
  entity_id uuid not null,
  provider_id text not null,
  created_at timestamptz not null default now(),
  unique (connection_id, entity_type, entity_id),
  foreign key (workspace_id, connection_id) references public.connections (workspace_id, id) on delete cascade
);

create table public.outbox_jobs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  connection_id uuid,
  kind text not null,
  entity_type text not null,
  entity_id uuid not null,
  revision integer not null default 1,
  dedupe_key text not null unique,
  status public.job_status not null default 'queued',
  attempts integer not null default 0,
  lease_until timestamptz,
  run_after timestamptz not null default now(),
  last_error text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.webhook_receipts (
  id uuid primary key default gen_random_uuid(),
  provider public.connection_provider not null,
  delivery_id text not null,
  received_at timestamptz not null default now(),
  unique (provider, delivery_id)
);

create table public.activity_log (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  kind text not null,
  transport text,
  outcome text not null,
  correlation_id text,
  detail text not null default '',
  created_at timestamptz not null default now()
);

create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references public.workspaces (id) on delete set null,
  actor_id uuid,
  action text not null,
  entity_type text,
  entity_id uuid,
  created_at timestamptz not null default now()
);

create table public.rate_limit_buckets (
  bucket_key text primary key,
  window_started_at timestamptz not null,
  count integer not null default 0
);

create table public.agent_clients (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null,
  token_hash text not null unique,
  scopes text[] not null default array['book'],
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index outbox_claim_idx on public.outbox_jobs (status, run_after) where status in ('queued', 'failed');
create index activity_workspace_idx on public.activity_log (workspace_id, created_at desc);
create index connections_workspace_idx on public.connections (workspace_id);

create trigger connections_touch before update on public.connections
for each row execute function private.touch_updated_at();
create trigger outbox_touch before update on public.outbox_jobs
for each row execute function private.touch_updated_at();
