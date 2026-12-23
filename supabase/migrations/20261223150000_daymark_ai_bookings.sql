-- AI booking channels, verification evidence, isolated test history and activity fields.

alter table public.services
  add column if not exists channel_webmcp boolean not null default true,
  add column if not exists channel_remote_mcp boolean not null default true;

update public.services
set
  channel_webmcp = channel_ai,
  channel_remote_mcp = channel_ai
where channel_webmcp is distinct from channel_ai
   or channel_remote_mcp is distinct from channel_ai;

create table public.ai_booking_settings (
  workspace_id uuid primary key references public.workspaces (id) on delete cascade,
  website_ai_enabled boolean not null default true,
  remote_mcp_enabled boolean not null default true,
  enquiry_enabled boolean not null default true,
  config_revision bigint not null default 1,
  updated_at timestamptz not null default now()
);

insert into public.ai_booking_settings (workspace_id)
select id from public.workspaces
on conflict (workspace_id) do nothing;

create table public.ai_connection_checks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  channel text not null check (channel in ('webmcp', 'remote_mcp')),
  status text not null,
  checked_at timestamptz not null default now(),
  config_revision bigint not null,
  passed text[] not null default '{}',
  failure text,
  next_action text,
  evidence jsonb not null default '{}'::jsonb,
  browser_supported boolean,
  unique (workspace_id, channel)
);

create table public.ai_test_journeys (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  connection text not null check (connection in ('webmcp', 'remote_mcp')),
  service_id uuid,
  service_name text not null default '',
  scenario text not null default 'normal',
  requested_date text,
  requested_period text,
  outcome text not null default 'started',
  customer_name text,
  local_date text,
  local_time text,
  timezone text,
  calendar_result text,
  crm_result text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.ai_test_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  journey_id uuid not null references public.ai_test_journeys (id) on delete cascade,
  created_at timestamptz not null default now(),
  kind text not null,
  detail text not null default '',
  outcome text
);

alter table public.agent_runs
  add column if not exists service_id uuid,
  add column if not exists customer_name text,
  add column if not exists acquisition_source text,
  add column if not exists booking_channel text,
  add column if not exists probe boolean not null default false;

create index if not exists ai_test_journeys_workspace_created_idx
  on public.ai_test_journeys (workspace_id, created_at desc);
create index if not exists ai_connection_checks_workspace_idx
  on public.ai_connection_checks (workspace_id, channel);
create index if not exists agent_runs_workspace_probe_idx
  on public.agent_runs (workspace_id, environment, probe, started_at desc);

create trigger ai_booking_settings_touch before update on public.ai_booking_settings
for each row execute function private.touch_updated_at();
create trigger ai_test_journeys_touch before update on public.ai_test_journeys
for each row execute function private.touch_updated_at();

do $$
declare
  t text;
begin
  foreach t in array array[
    'ai_booking_settings','ai_connection_checks','ai_test_journeys','ai_test_events'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on table public.%I to service_role', t);
  end loop;
end;
$$;

grant select on public.ai_booking_settings to authenticated;
grant select on public.ai_connection_checks to authenticated;
grant select on public.ai_test_journeys to authenticated;
grant select on public.ai_test_events to authenticated;

create policy ai_booking_settings_member_select on public.ai_booking_settings
  for select to authenticated
  using (private.is_member(workspace_id));

create policy ai_connection_checks_member_select on public.ai_connection_checks
  for select to authenticated
  using (private.is_member(workspace_id));

create policy ai_test_journeys_member_select on public.ai_test_journeys
  for select to authenticated
  using (private.is_member(workspace_id));

create policy ai_test_events_member_select on public.ai_test_events
  for select to authenticated
  using (private.is_member(workspace_id));

create or replace function public.daymark_ensure_ai_booking_settings()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.ai_booking_settings (workspace_id)
  values (new.id)
  on conflict (workspace_id) do nothing;
  return new;
end;
$$;

drop trigger if exists workspaces_ai_booking_settings on public.workspaces;
create trigger workspaces_ai_booking_settings
after insert on public.workspaces
for each row execute function public.daymark_ensure_ai_booking_settings();

revoke all on function public.daymark_ensure_ai_booking_settings() from public, anon, authenticated;
grant execute on function public.daymark_ensure_ai_booking_settings() to service_role;
