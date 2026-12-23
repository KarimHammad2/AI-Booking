-- Booking lifecycle, provider credentials and durable sync mappings.

alter table public.memberships
  add column if not exists can_view_reports boolean not null default true;

alter table public.bookings
  add column if not exists confirmed_at timestamptz,
  add column if not exists completed_at timestamptz,
  add column if not exists no_show_at timestamptz,
  add column if not exists acquisition_source text,
  add column if not exists analytics_session_id text,
  add column if not exists agent_run_id uuid,
  add column if not exists pending_starts_at timestamptz,
  add column if not exists pending_ends_at timestamptz,
  add column if not exists pending_local_date date,
  add column if not exists pending_local_time time,
  add column if not exists pending_timezone text;

alter table public.booking_intents
  add column if not exists analytics_session_id text,
  add column if not exists agent_run_id uuid,
  add column if not exists approval_nonce_hash text,
  add column if not exists approval_nonce_expires_at timestamptz,
  add column if not exists declined_at timestamptz,
  add column if not exists verified_client_id text;

alter table public.leads
  add column if not exists crm_state text not null default 'not_required';

create table if not exists public.widget_sessions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  token_hash text not null unique,
  origin text,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists widget_sessions_workspace_idx on public.widget_sessions (workspace_id, expires_at);

alter table public.widget_sessions enable row level security;
revoke all on table public.widget_sessions from public, anon, authenticated;
grant select, insert, update, delete on table public.widget_sessions to service_role;

update public.bookings
set confirmed_at = created_at
where confirmed_at is null
  and status in ('confirmed', 'pending_calendar', 'cancelled', 'completed', 'no_show');

create or replace function public.daymark_store_credentials(
  p_connection_id uuid,
  p_workspace_id uuid,
  p_ciphertext text,
  p_expires_at timestamptz
) returns void
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
begin
  insert into private.provider_credentials (connection_id, workspace_id, ciphertext, expires_at, updated_at)
  values (p_connection_id, p_workspace_id, p_ciphertext, p_expires_at, now())
  on conflict (connection_id) do update
    set ciphertext = excluded.ciphertext,
        expires_at = excluded.expires_at,
        workspace_id = excluded.workspace_id,
        updated_at = now();
end;
$$;

create or replace function public.daymark_read_credentials(p_connection_id uuid)
returns table (ciphertext text, expires_at timestamptz)
language sql
security definer
set search_path = public, private, pg_temp
as $$
  select c.ciphertext, c.expires_at
  from private.provider_credentials c
  where c.connection_id = p_connection_id;
$$;

create or replace function public.daymark_delete_credentials(p_connection_id uuid)
returns void
language sql
security definer
set search_path = public, private, pg_temp
as $$
  delete from private.provider_credentials where connection_id = p_connection_id;
$$;

revoke all on function public.daymark_store_credentials(uuid, uuid, text, timestamptz) from public, anon, authenticated;
revoke all on function public.daymark_read_credentials(uuid) from public, anon, authenticated;
revoke all on function public.daymark_delete_credentials(uuid) from public, anon, authenticated;
grant execute on function public.daymark_store_credentials(uuid, uuid, text, timestamptz) to service_role;
grant execute on function public.daymark_read_credentials(uuid) to service_role;
grant execute on function public.daymark_delete_credentials(uuid) to service_role;

create or replace function public.daymark_confirm_booking(
  p_intent_id uuid,
  p_approval_token_hash text,
  p_actor_key text,
  p_idempotency_key text,
  p_fingerprint text,
  p_receipt_token_hash text,
  p_public_reference text,
  p_require_calendar boolean
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_intent public.booking_intents%rowtype;
  v_service public.services%rowtype;
  v_settings public.schedule_settings%rowtype;
  v_existing jsonb;
  v_lead_id uuid;
  v_booking_id uuid;
  v_status public.booking_status;
  v_buffer interval;
  v_email text;
begin
  select result into v_existing
  from public.idempotency_keys
  where workspace_id = (select workspace_id from public.booking_intents where id = p_intent_id)
    and actor_key = p_actor_key
    and operation = 'confirm_booking'
    and idempotency_key = p_idempotency_key;

  if v_existing is not null then
    if (select fingerprint from public.idempotency_keys
        where workspace_id = (select workspace_id from public.booking_intents where id = p_intent_id)
          and actor_key = p_actor_key
          and operation = 'confirm_booking'
          and idempotency_key = p_idempotency_key) <> p_fingerprint then
      raise exception 'idempotency_conflict';
    end if;
    return v_existing;
  end if;

  select * into v_intent from public.booking_intents where id = p_intent_id for update;
  if not found then
    raise exception 'intent_not_found';
  end if;
  if v_intent.approval_token_hash <> p_approval_token_hash then
    raise exception 'approval_required';
  end if;
  if v_intent.status = 'consumed' then
    raise exception 'intent_consumed';
  end if;
  if v_intent.status = 'declined' then
    raise exception 'approval_declined';
  end if;
  if v_intent.status <> 'pending_approval' or v_intent.expires_at <= now() then
    raise exception 'intent_expired';
  end if;
  if v_intent.contact_name is null or v_intent.contact_email is null then
    raise exception 'contact_required';
  end if;

  select * into v_settings from public.schedule_settings where workspace_id = v_intent.workspace_id for update;
  if v_settings.revision <> v_intent.schedule_revision then
    raise exception 'schedule_changed';
  end if;

  select * into v_service from public.services where id = v_intent.service_id and workspace_id = v_intent.workspace_id;
  if not found or not v_service.active or v_service.archived_at is not null then
    raise exception 'service_unavailable';
  end if;

  v_email := lower(btrim(v_intent.contact_email));
  insert into public.leads (
    workspace_id, email, email_normalized, name, phone, first_source, stage, service_interest
  ) values (
    v_intent.workspace_id, v_intent.contact_email, v_email, v_intent.contact_name,
    coalesce(v_intent.contact_phone, ''), v_intent.channel, 'Booked', v_service.name
  )
  on conflict (workspace_id, email_normalized) do update
    set name = excluded.name,
        phone = case when excluded.phone = '' then public.leads.phone else excluded.phone end,
        stage = 'Booked',
        service_interest = excluded.service_interest,
        last_activity_at = now()
  returning id into v_lead_id;

  v_status := case when p_require_calendar then 'pending_calendar' else 'confirmed' end;
  v_buffer := make_interval(mins => v_settings.buffer_minutes);

  insert into public.bookings (
    workspace_id, resource_id, service_id, lead_id, intent_id, public_reference,
    contact_name, contact_email, contact_phone, service_name, duration_minutes, location,
    starts_at, ends_at, timezone, local_date, local_time, source, transport, verified_client_id, status,
    receipt_token_hash, calendar_state, crm_state, answers, confirmed_at,
    analytics_session_id, agent_run_id
  ) values (
    v_intent.workspace_id, v_intent.resource_id, v_intent.service_id, v_lead_id, v_intent.id, p_public_reference,
    v_intent.contact_name, v_intent.contact_email, coalesce(v_intent.contact_phone, ''),
    v_service.name, v_service.duration_minutes, v_service.location,
    v_intent.starts_at, v_intent.ends_at, v_intent.timezone, v_intent.local_date, v_intent.local_time,
    v_intent.channel, v_intent.transport, v_intent.verified_client_id, v_status, p_receipt_token_hash,
    case when p_require_calendar then 'pending' else 'not_required' end,
    'queued',
    coalesce(v_intent.answers, '[]'::jsonb),
    case when p_require_calendar then null else now() end,
    v_intent.analytics_session_id,
    v_intent.agent_run_id
  ) returning id into v_booking_id;

  insert into public.occupancy (workspace_id, resource_id, booking_id, buffered_range, active)
  values (
    v_intent.workspace_id,
    v_intent.resource_id,
    v_booking_id,
    tstzrange(v_intent.starts_at, v_intent.ends_at + v_buffer, '[)'),
    true
  );

  update public.booking_intents
    set status = 'consumed', approval_nonce_hash = null, approval_nonce_expires_at = null
    where id = v_intent.id;

  insert into public.booking_events (workspace_id, booking_id, kind, detail)
  values (
    v_intent.workspace_id,
    v_booking_id,
    case when p_require_calendar then 'pending' else 'confirmed' end,
    v_intent.channel::text
  );

  insert into public.lead_events (workspace_id, lead_id, kind, body)
  values (v_intent.workspace_id, v_lead_id, 'booked', v_service.name);

  insert into public.outbox_jobs (workspace_id, kind, entity_type, entity_id, dedupe_key, payload)
  values (
    v_intent.workspace_id,
    case when p_require_calendar then 'calendar_create' else 'crm_sync_booking' end,
    'booking',
    v_booking_id,
    v_intent.workspace_id::text || ':' || v_booking_id::text || ':1:' || case when p_require_calendar then 'calendar_create' else 'crm_sync_booking' end,
    jsonb_build_object('booking_id', v_booking_id)
  );

  v_existing := jsonb_build_object(
    'booking_id', v_booking_id,
    'lead_id', v_lead_id,
    'status', v_status,
    'public_reference', p_public_reference
  );

  insert into public.idempotency_keys (workspace_id, actor_key, operation, idempotency_key, fingerprint, result)
  values (v_intent.workspace_id, p_actor_key, 'confirm_booking', p_idempotency_key, p_fingerprint, v_existing);

  return v_existing;
exception
  when exclusion_violation then
    raise exception 'slot_taken';
end;
$$;

create or replace function public.daymark_reschedule_booking(
  p_workspace_id uuid,
  p_booking_id uuid,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_local_date date,
  p_local_time time,
  p_timezone text,
  p_require_calendar boolean default false
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_booking public.bookings%rowtype;
  v_settings public.schedule_settings%rowtype;
  v_buffer interval;
begin
  select * into v_booking from public.bookings
  where id = p_booking_id and workspace_id = p_workspace_id
  for update;
  if not found or v_booking.status in ('cancelled', 'completed', 'no_show') then
    raise exception 'booking_not_found';
  end if;

  select * into v_settings from public.schedule_settings where workspace_id = p_workspace_id for update;
  v_buffer := make_interval(mins => v_settings.buffer_minutes);

  if p_require_calendar then
    update public.bookings
      set pending_starts_at = p_starts_at,
          pending_ends_at = p_ends_at,
          pending_local_date = p_local_date,
          pending_local_time = p_local_time,
          pending_timezone = p_timezone,
          version = version + 1,
          status = 'pending_calendar',
          calendar_state = 'pending'
      where id = v_booking.id;
    insert into public.booking_events (workspace_id, booking_id, kind, detail)
    values (p_workspace_id, p_booking_id, 'reschedule_pending', '');
  else
    update public.occupancy set active = false where booking_id = v_booking.id and active;
    begin
      insert into public.occupancy (workspace_id, resource_id, booking_id, buffered_range, active)
      values (
        p_workspace_id, v_booking.resource_id, v_booking.id,
        tstzrange(p_starts_at, p_ends_at + v_buffer, '[)'),
        true
      );
    exception
      when exclusion_violation then
        update public.occupancy set active = true
        where booking_id = v_booking.id
          and id = (
            select id from public.occupancy
            where booking_id = v_booking.id
            order by created_at desc
            limit 1
          );
        raise exception 'slot_taken';
    end;

    update public.bookings
      set starts_at = p_starts_at,
          ends_at = p_ends_at,
          local_date = p_local_date,
          local_time = p_local_time,
          timezone = p_timezone,
          pending_starts_at = null,
          pending_ends_at = null,
          pending_local_date = null,
          pending_local_time = null,
          pending_timezone = null,
          version = version + 1,
          status = 'confirmed',
          confirmed_at = coalesce(confirmed_at, now())
      where id = v_booking.id;

    insert into public.booking_events (workspace_id, booking_id, kind, detail)
    values (p_workspace_id, p_booking_id, 'rescheduled', '');
  end if;

  insert into public.outbox_jobs (workspace_id, kind, entity_type, entity_id, revision, dedupe_key, payload)
  values (
    p_workspace_id, 'calendar_update', 'booking', p_booking_id, v_booking.version + 1,
    p_workspace_id::text || ':' || p_booking_id::text || ':' || (v_booking.version + 1)::text || ':calendar_update',
    jsonb_build_object('booking_id', p_booking_id)
  );
  insert into public.outbox_jobs (workspace_id, kind, entity_type, entity_id, revision, dedupe_key, payload)
  values (
    p_workspace_id, 'crm_sync_booking', 'booking', p_booking_id, v_booking.version + 1,
    p_workspace_id::text || ':' || p_booking_id::text || ':' || (v_booking.version + 1)::text || ':crm_sync_booking',
    jsonb_build_object('booking_id', p_booking_id)
  );

  return jsonb_build_object(
    'booking_id', p_booking_id,
    'status', case when p_require_calendar then 'pending_calendar' else 'confirmed' end
  );
end;
$$;

create or replace function public.daymark_apply_pending_move(p_booking_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_booking public.bookings%rowtype;
  v_settings public.schedule_settings%rowtype;
  v_buffer interval;
begin
  select * into v_booking from public.bookings where id = p_booking_id for update;
  if not found or v_booking.pending_starts_at is null then
    return;
  end if;
  select * into v_settings from public.schedule_settings where workspace_id = v_booking.workspace_id;
  v_buffer := make_interval(mins => v_settings.buffer_minutes);

  update public.occupancy set active = false where booking_id = v_booking.id and active;
  insert into public.occupancy (workspace_id, resource_id, booking_id, buffered_range, active)
  values (
    v_booking.workspace_id, v_booking.resource_id, v_booking.id,
    tstzrange(v_booking.pending_starts_at, v_booking.pending_ends_at + v_buffer, '[)'),
    true
  );

  update public.bookings
    set starts_at = pending_starts_at,
        ends_at = pending_ends_at,
        local_date = pending_local_date,
        local_time = pending_local_time,
        timezone = coalesce(pending_timezone, timezone),
        pending_starts_at = null,
        pending_ends_at = null,
        pending_local_date = null,
        pending_local_time = null,
        pending_timezone = null,
        status = 'confirmed',
        confirmed_at = coalesce(confirmed_at, now()),
        calendar_state = 'synced'
    where id = v_booking.id;

  insert into public.booking_events (workspace_id, booking_id, kind, detail)
  values (v_booking.workspace_id, v_booking.id, 'rescheduled', '');
end;
$$;

create or replace function public.daymark_mark_booking_outcome(
  p_workspace_id uuid,
  p_booking_id uuid,
  p_outcome text
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_booking public.bookings%rowtype;
begin
  if p_outcome not in ('completed', 'no_show') then
    raise exception 'validation_error';
  end if;
  select * into v_booking from public.bookings
  where id = p_booking_id and workspace_id = p_workspace_id
  for update;
  if not found then
    raise exception 'booking_not_found';
  end if;
  if v_booking.status = 'cancelled' then
    raise exception 'booking_not_found';
  end if;
  if v_booking.status::text = p_outcome then
    return jsonb_build_object('booking_id', p_booking_id, 'status', p_outcome);
  end if;
  if v_booking.status not in ('confirmed', 'pending_calendar') then
    raise exception 'validation_error';
  end if;

  update public.bookings
    set status = p_outcome::public.booking_status,
        completed_at = case when p_outcome = 'completed' then now() else completed_at end,
        no_show_at = case when p_outcome = 'no_show' then now() else no_show_at end,
        version = version + 1
    where id = v_booking.id;

  update public.occupancy set active = false where booking_id = v_booking.id and active;

  insert into public.booking_events (workspace_id, booking_id, kind, detail)
  values (p_workspace_id, p_booking_id, p_outcome, '');

  return jsonb_build_object('booking_id', p_booking_id, 'status', p_outcome);
end;
$$;

create or replace function public.daymark_decline_intent(p_intent_id uuid, p_approval_token_hash text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_intent public.booking_intents%rowtype;
begin
  select * into v_intent from public.booking_intents where id = p_intent_id for update;
  if not found then
    raise exception 'intent_not_found';
  end if;
  if v_intent.approval_token_hash <> p_approval_token_hash then
    raise exception 'approval_required';
  end if;
  if v_intent.status = 'declined' then
    return jsonb_build_object('intent_id', p_intent_id, 'status', 'declined');
  end if;
  if v_intent.status <> 'pending_approval' then
    raise exception 'intent_consumed';
  end if;
  update public.booking_intents
    set status = 'declined', declined_at = now(), approval_nonce_hash = null
    where id = p_intent_id;
  return jsonb_build_object('intent_id', p_intent_id, 'status', 'declined');
end;
$$;

create or replace function public.daymark_claim_jobs(p_limit integer, p_lease_seconds integer)
returns setof public.outbox_jobs
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  return query
  with picked as (
    select id
    from public.outbox_jobs
    where (
        status in ('queued', 'failed')
        or (status = 'leased' and lease_until is not null and lease_until < now())
      )
      and run_after <= now()
      and (lease_until is null or lease_until < now())
    order by created_at
    for update skip locked
    limit greatest(p_limit, 1)
  )
  update public.outbox_jobs j
    set status = 'leased',
        lease_until = now() + make_interval(secs => p_lease_seconds),
        attempts = attempts + 1
  from picked
  where j.id = picked.id
  returning j.*;
end;
$$;

revoke all on function public.daymark_confirm_booking(uuid, text, text, text, text, text, text, boolean) from public, anon, authenticated;
revoke all on function public.daymark_reschedule_booking(uuid, uuid, timestamptz, timestamptz, date, time, text) from public, anon, authenticated;
revoke all on function public.daymark_reschedule_booking(uuid, uuid, timestamptz, timestamptz, date, time, text, boolean) from public, anon, authenticated;
revoke all on function public.daymark_apply_pending_move(uuid) from public, anon, authenticated;
revoke all on function public.daymark_mark_booking_outcome(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.daymark_decline_intent(uuid, text) from public, anon, authenticated;
revoke all on function public.daymark_claim_jobs(integer, integer) from public, anon, authenticated;

grant execute on function public.daymark_confirm_booking(uuid, text, text, text, text, text, text, boolean) to service_role;
grant execute on function public.daymark_reschedule_booking(uuid, uuid, timestamptz, timestamptz, date, time, text, boolean) to service_role;
grant execute on function public.daymark_apply_pending_move(uuid) to service_role;
grant execute on function public.daymark_mark_booking_outcome(uuid, uuid, text) to service_role;
grant execute on function public.daymark_decline_intent(uuid, text) to service_role;
grant execute on function public.daymark_claim_jobs(integer, integer) to service_role;

drop function if exists public.daymark_reschedule_booking(uuid, uuid, timestamptz, timestamptz, date, time, text);
