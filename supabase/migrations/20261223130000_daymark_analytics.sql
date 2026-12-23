-- Analytics facts, ingestion diagnostics and workspace-scoped reporting.

create table public.tracking_installations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null unique references public.workspaces (id) on delete cascade,
  public_id text not null unique,
  allowed_origins text[] not null default '{}',
  mode text not null default 'booking' check (mode in ('booking', 'analytics', 'both')),
  enabled boolean not null default true,
  consent_required boolean not null default true,
  coverage_started_at timestamptz,
  last_event_at timestamptz,
  last_widget_at timestamptz,
  last_host_at timestamptz,
  observed_domains text[] not null default '{}',
  accepted_batches integer not null default 0,
  rejected_batches integer not null default 0,
  dropped_events integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.analytics_sessions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  installation_id uuid not null references public.tracking_installations (id) on delete cascade,
  environment text not null default 'live' check (environment in ('live', 'test')),
  visitor_id text,
  session_id text not null,
  started_at timestamptz not null,
  last_seen_at timestamptz not null,
  entry_source text not null default 'direct',
  entry_source_kind text not null default 'direct',
  referrer_host text,
  landing_path text,
  campaign text,
  device_class text,
  browser_family text,
  consent text not null default 'unknown',
  unique (workspace_id, environment, session_id)
);

create table public.analytics_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  environment text not null default 'live' check (environment in ('live', 'test')),
  event_id text not null,
  event_version integer not null default 1,
  name text not null,
  evidence text not null,
  event_time timestamptz not null,
  received_at timestamptz not null default now(),
  session_id text,
  flow_id text,
  journey_id text,
  service_id uuid,
  transport text,
  reason text,
  metadata jsonb not null default '{}'::jsonb,
  unique (workspace_id, environment, evidence, event_id)
);

create table public.agent_runs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  environment text not null default 'live' check (environment in ('live', 'test')),
  run_id text not null,
  client_id text,
  client_evidence text not null default 'unknown',
  transport text not null,
  started_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  outcome text,
  intent_id uuid,
  booking_id uuid,
  session_id text,
  unique (workspace_id, environment, run_id)
);

create table public.agent_calls (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  run_id uuid not null references public.agent_runs (id) on delete cascade,
  tool text not null,
  transport text not null,
  started_at timestamptz not null default now(),
  duration_ms integer,
  outcome text not null,
  attempt integer not null default 1,
  request_id text,
  unique (workspace_id, request_id)
);

create table public.analytics_settings (
  workspace_id uuid primary key references public.workspaces (id) on delete cascade,
  event_retention_days integer not null default 396,
  aggregate_retention_days integer not null default 760,
  attribution_hours integer not null default 24,
  inactivity_minutes integer not null default 30,
  server_traffic_secret_hash text
);

create table public.analytics_daily (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  environment text not null default 'live',
  day date not null,
  metric text not null,
  value integer not null default 0,
  primary key (workspace_id, environment, day, metric)
);

create index analytics_events_workspace_time_idx on public.analytics_events (workspace_id, environment, event_time);
create index analytics_events_session_idx on public.analytics_events (workspace_id, session_id, event_time);
create index analytics_sessions_workspace_started_idx on public.analytics_sessions (workspace_id, environment, started_at);
create index agent_runs_workspace_started_idx on public.agent_runs (workspace_id, environment, started_at);
create index bookings_confirmed_at_idx on public.bookings (workspace_id, confirmed_at);

insert into public.tracking_installations (workspace_id, public_id, allowed_origins)
select workspace_id, public_installation_id, allowed_origins
from public.widget_settings
on conflict (workspace_id) do nothing;

insert into public.analytics_settings (workspace_id)
select id from public.workspaces
on conflict (workspace_id) do nothing;

do $$
declare
  t text;
begin
  foreach t in array array[
    'tracking_installations','analytics_sessions','analytics_events','agent_runs',
    'agent_calls','analytics_settings','analytics_daily'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on table public.%I to service_role', t);
  end loop;
end;
$$;

grant select on public.tracking_installations to authenticated;
create policy tracking_member_select on public.tracking_installations
  for select to authenticated
  using (private.is_member(workspace_id));

create or replace function public.daymark_report_period(
  p_workspace_id uuid,
  p_from timestamptz,
  p_to timestamptz,
  p_environment text default 'live'
) returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_visitors integer;
  v_sessions integer;
  v_views integer;
  v_leads integer;
  v_converted integer;
  v_confirmed integer;
  v_website integer;
  v_ai integer;
  v_manual integer;
  v_unknown integer;
  v_ai_visitors integer;
  v_ai_sessions integer;
  v_ai_converted integer;
  v_journeys integer;
  v_clients integer;
  v_calls integer;
  v_agent_confirmed integer;
  v_influenced integer;
  v_linked integer;
  v_opens integer;
  v_widget_bookings integer;
  v_crawlers integer;
  v_funnel jsonb;
  v_agent_funnel jsonb;
begin
  select count(distinct visitor_id) into v_visitors
  from public.analytics_sessions
  where workspace_id = p_workspace_id and environment = p_environment
    and started_at >= p_from and started_at < p_to
    and visitor_id is not null and consent = 'granted';

  select count(*) into v_sessions
  from public.analytics_sessions
  where workspace_id = p_workspace_id and environment = p_environment
    and started_at >= p_from and started_at < p_to
    and consent = 'granted';

  select count(*) into v_views
  from public.analytics_events
  where workspace_id = p_workspace_id and environment = p_environment
    and name = 'page_view' and evidence = 'browser'
    and event_time >= p_from and event_time < p_to;

  select count(*) into v_leads
  from public.leads
  where workspace_id = p_workspace_id and created_at >= p_from and created_at < p_to;

  select count(*) into v_converted
  from public.leads l
  where l.workspace_id = p_workspace_id and l.created_at >= p_from and l.created_at < p_to
    and exists (
      select 1 from public.bookings b
      where b.lead_id = l.id
        and b.confirmed_at is not null
        and b.confirmed_at < p_to
        and b.status in ('confirmed', 'pending_calendar', 'completed', 'no_show', 'cancelled')
    );

  select
    count(*) filter (where confirmed_at is not null),
    count(*) filter (where confirmed_at is not null and source = 'Website'),
    count(*) filter (where confirmed_at is not null and source = 'AI agent'),
    count(*) filter (where confirmed_at is not null and source = 'Manual'),
    count(*) filter (where confirmed_at is not null and source = 'Unknown')
  into v_confirmed, v_website, v_ai, v_manual, v_unknown
  from public.bookings
  where workspace_id = p_workspace_id
    and confirmed_at >= p_from and confirmed_at < p_to;

  select count(distinct s.visitor_id) into v_ai_visitors
  from public.analytics_sessions s
  where s.workspace_id = p_workspace_id and s.environment = p_environment
    and s.started_at >= p_from and s.started_at < p_to
    and s.visitor_id is not null and s.consent = 'granted'
    and s.entry_source_kind = 'ai_referral';

  select count(*) into v_ai_sessions
  from public.analytics_sessions s
  where s.workspace_id = p_workspace_id and s.environment = p_environment
    and s.started_at >= p_from and s.started_at < p_to
    and s.consent = 'granted' and s.entry_source_kind = 'ai_referral';

  select count(*) into v_ai_converted
  from public.analytics_sessions s
  where s.workspace_id = p_workspace_id and s.environment = p_environment
    and s.started_at >= p_from and s.started_at < p_to
    and s.consent = 'granted' and s.entry_source_kind = 'ai_referral'
    and exists (
      select 1 from public.bookings b
      where b.workspace_id = s.workspace_id
        and b.analytics_session_id = s.session_id
        and b.confirmed_at is not null
        and b.confirmed_at <= s.started_at + interval '24 hours'
    );

  select count(*) into v_linked
  from public.analytics_sessions s
  where s.workspace_id = p_workspace_id and s.environment = p_environment
    and s.started_at >= p_from and s.started_at < p_to
    and s.consent = 'granted'
    and exists (
      select 1 from public.bookings b
      where b.workspace_id = s.workspace_id
        and b.analytics_session_id = s.session_id
        and b.confirmed_at is not null
        and b.confirmed_at <= s.started_at + interval '24 hours'
    );

  select count(distinct session_id) into v_opens
  from public.analytics_events
  where workspace_id = p_workspace_id and environment = p_environment
    and name = 'widget_opened' and event_time >= p_from and event_time < p_to;

  select count(distinct e.session_id) into v_widget_bookings
  from public.analytics_events e
  join public.bookings b on b.workspace_id = e.workspace_id and b.analytics_session_id = e.session_id
  where e.workspace_id = p_workspace_id and e.environment = p_environment
    and e.name = 'widget_opened' and e.event_time >= p_from and e.event_time < p_to
    and b.confirmed_at is not null and b.source = 'Website';

  select count(*) into v_journeys
  from public.agent_runs
  where workspace_id = p_workspace_id and environment = p_environment
    and started_at >= p_from and started_at < p_to
    and coalesce(outcome, '') <> 'discovery';

  select count(distinct client_id) into v_clients
  from public.agent_runs
  where workspace_id = p_workspace_id and environment = p_environment
    and started_at >= p_from and started_at < p_to
    and client_id is not null and client_evidence = 'verified';

  select count(*) into v_calls
  from public.agent_calls c
  join public.agent_runs r on r.id = c.run_id
  where r.workspace_id = p_workspace_id and r.environment = p_environment
    and r.started_at >= p_from and r.started_at < p_to;

  select count(*) into v_agent_confirmed
  from public.agent_runs
  where workspace_id = p_workspace_id and environment = p_environment
    and started_at >= p_from and started_at < p_to
    and outcome = 'confirmed';

  select count(distinct b.id) into v_influenced
  from public.bookings b
  where b.workspace_id = p_workspace_id
    and b.confirmed_at >= p_from and b.confirmed_at < p_to
    and (
      b.source = 'AI agent'
      or exists (
        select 1 from public.analytics_sessions s
        where s.workspace_id = b.workspace_id
          and s.session_id = b.analytics_session_id
          and s.entry_source_kind = 'ai_referral'
      )
    );

  select count(*) into v_crawlers
  from public.analytics_events
  where workspace_id = p_workspace_id and environment = p_environment
    and name = 'server_fetch' and evidence = 'server'
    and event_time >= p_from and event_time < p_to
    and coalesce(metadata ->> 'automation', '') in ('crawler', 'search_crawler', 'training_crawler');

  with steps as (
    select s.session_id,
      true as session_started,
      exists (select 1 from public.analytics_events e where e.workspace_id = s.workspace_id and e.session_id = s.session_id and e.name = 'widget_opened') as opened,
      exists (select 1 from public.analytics_events e where e.workspace_id = s.workspace_id and e.session_id = s.session_id and e.name = 'service_selected') as service_selected,
      exists (select 1 from public.analytics_events e where e.workspace_id = s.workspace_id and e.session_id = s.session_id and e.name = 'availability_checked') as availability_checked,
      exists (select 1 from public.analytics_events e where e.workspace_id = s.workspace_id and e.session_id = s.session_id and e.name = 'slot_selected') as slot_selected,
      exists (select 1 from public.analytics_events e where e.workspace_id = s.workspace_id and e.session_id = s.session_id and e.name = 'review_viewed') as review_viewed,
      exists (select 1 from public.bookings b where b.workspace_id = s.workspace_id and b.analytics_session_id = s.session_id and b.confirmed_at is not null and b.source = 'Website') as approved,
      exists (select 1 from public.bookings b where b.workspace_id = s.workspace_id and b.analytics_session_id = s.session_id and b.confirmed_at is not null and b.source = 'Website') as confirmed
    from public.analytics_sessions s
    where s.workspace_id = p_workspace_id and s.environment = p_environment
      and s.started_at >= p_from and s.started_at < p_to and s.consent = 'granted'
  )
  select jsonb_build_array(
    count(*),
    count(*) filter (where opened),
    count(*) filter (where opened and service_selected),
    count(*) filter (where opened and service_selected and availability_checked),
    count(*) filter (where opened and service_selected and availability_checked and slot_selected),
    count(*) filter (where opened and service_selected and availability_checked and slot_selected and review_viewed),
    count(*) filter (where opened and service_selected and availability_checked and slot_selected and review_viewed and approved),
    count(*) filter (where opened and service_selected and availability_checked and slot_selected and review_viewed and confirmed)
  ) into v_funnel from steps;

  with journeys as (
    select r.*,
      exists (select 1 from public.agent_calls c where c.run_id = r.id and c.tool = 'get_availability' and c.outcome in ('ok', 'no_slots')) as checked,
      (r.outcome in ('approval_requested', 'declined', 'confirmed') or r.intent_id is not null) as approval_requested,
      r.outcome in ('confirmed', 'approved') or r.booking_id is not null as approved,
      r.outcome = 'confirmed' as confirmed
    from public.agent_runs r
    where r.workspace_id = p_workspace_id and r.environment = p_environment
      and r.started_at >= p_from and r.started_at < p_to
      and coalesce(r.outcome, '') <> 'discovery'
  )
  select jsonb_build_array(
    count(*),
    count(*) filter (where checked),
    count(*) filter (where checked and approval_requested),
    count(*) filter (where checked and approval_requested and approved),
    count(*) filter (where checked and approval_requested and approved and confirmed)
  ) into v_agent_funnel from journeys;

  return jsonb_build_object(
    'visitors', coalesce(v_visitors, 0),
    'sessions', coalesce(v_sessions, 0),
    'page_views', coalesce(v_views, 0),
    'new_leads', coalesce(v_leads, 0),
    'converted_leads', coalesce(v_converted, 0),
    'confirmed_bookings', coalesce(v_confirmed, 0),
    'website_bookings', coalesce(v_website, 0),
    'ai_bookings', coalesce(v_ai, 0),
    'manual_bookings', coalesce(v_manual, 0),
    'unknown_bookings', coalesce(v_unknown, 0),
    'ai_referred_visitors', coalesce(v_ai_visitors, 0),
    'ai_referred_sessions', coalesce(v_ai_sessions, 0),
    'ai_referral_converted_sessions', coalesce(v_ai_converted, 0),
    'linked_sessions', coalesce(v_linked, 0),
    'widget_opens', coalesce(v_opens, 0),
    'widget_bookings', coalesce(v_widget_bookings, 0),
    'agent_journeys', coalesce(v_journeys, 0),
    'agent_clients', coalesce(v_clients, 0),
    'agent_calls', coalesce(v_calls, 0),
    'agent_confirmed', coalesce(v_agent_confirmed, 0),
    'ai_influenced_bookings', coalesce(v_influenced, 0),
    'crawler_requests', coalesce(v_crawlers, 0),
    'website_funnel', coalesce(v_funnel, '[0,0,0,0,0,0,0,0]'::jsonb),
    'agent_funnel', coalesce(v_agent_funnel, '[0,0,0,0,0]'::jsonb)
  );
end;
$$;

create or replace function public.daymark_purge_analytics(p_workspace_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_days integer;
  v_events integer;
begin
  select event_retention_days into v_days from public.analytics_settings where workspace_id = p_workspace_id;
  v_days := coalesce(v_days, 396);
  delete from public.analytics_events
  where workspace_id = p_workspace_id and received_at < now() - make_interval(days => v_days);
  get diagnostics v_events = row_count;
  delete from public.analytics_sessions
  where workspace_id = p_workspace_id and last_seen_at < now() - make_interval(days => v_days);
  return jsonb_build_object('deleted_events', v_events);
end;
$$;

revoke all on function public.daymark_report_period(uuid, timestamptz, timestamptz, text) from public, anon, authenticated;
revoke all on function public.daymark_purge_analytics(uuid) from public, anon, authenticated;
grant execute on function public.daymark_report_period(uuid, timestamptz, timestamptz, text) to service_role;
grant execute on function public.daymark_purge_analytics(uuid) to service_role;

create trigger tracking_installations_touch before update on public.tracking_installations
for each row execute function private.touch_updated_at();
