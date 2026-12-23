-- Transactional booking operations. Execute is limited to the server role.

create or replace function public.daymark_create_workspace(
  p_user_id uuid,
  p_name text,
  p_location text,
  p_slug text,
  p_service_name text,
  p_duration integer,
  p_meeting_type public.meeting_type,
  p_days_open boolean[],
  p_opening time,
  p_closing time
) returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_workspace uuid;
  v_resource uuid;
  v_day integer;
begin
  if p_user_id is null then
    raise exception 'not_authenticated';
  end if;
  if p_slug in ('willow-nursery', 'book', 'embed', 'api', 'mcp', 'dashboard') then
    raise exception 'slug_reserved';
  end if;

  insert into public.profiles (id, full_name)
  values (p_user_id, '')
  on conflict (id) do nothing;

  insert into public.workspaces (slug, name, location, city, contact_email, timezone)
  values (
    p_slug,
    p_name,
    p_location,
    coalesce(nullif(split_part(p_location, ',', 2), ''), p_location),
    '',
    'Europe/London'
  )
  returning id into v_workspace;

  insert into public.memberships (workspace_id, user_id, role)
  values (v_workspace, p_user_id, 'owner');

  insert into public.resources (workspace_id, name, is_default)
  values (v_workspace, 'Main calendar', true)
  returning id into v_resource;

  insert into public.services (
    workspace_id, resource_id, name, duration_minutes, location, meeting_type, description
  ) values (
    v_workspace, v_resource, p_service_name, p_duration, p_location, p_meeting_type,
    'A first appointment for this workspace.'
  );

  insert into public.schedule_settings (workspace_id) values (v_workspace);
  insert into public.widget_settings (workspace_id) values (v_workspace);

  for v_day in 0..6 loop
    if coalesce(p_days_open[v_day + 1], false) then
      insert into public.weekly_hours (workspace_id, weekday, start_local, end_local)
      values (v_workspace, v_day, p_opening, p_closing);
    end if;
  end loop;

  insert into public.weekly_breaks (workspace_id, weekday, start_local, end_local)
  values (v_workspace, null, time '12:00', time '13:00');

  return v_workspace;
end;
$$;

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
    starts_at, ends_at, timezone, local_date, local_time, source, transport, status,
    receipt_token_hash, calendar_state, crm_state
  ) values (
    v_intent.workspace_id, v_intent.resource_id, v_intent.service_id, v_lead_id, v_intent.id, p_public_reference,
    v_intent.contact_name, v_intent.contact_email, coalesce(v_intent.contact_phone, ''),
    v_service.name, v_service.duration_minutes, v_service.location,
    v_intent.starts_at, v_intent.ends_at, v_intent.timezone, v_intent.local_date, v_intent.local_time,
    v_intent.channel, v_intent.transport, v_status, p_receipt_token_hash,
    case when p_require_calendar then 'pending' else 'not_required' end,
    'queued'
  ) returning id into v_booking_id;

  insert into public.occupancy (workspace_id, resource_id, booking_id, buffered_range, active)
  values (
    v_intent.workspace_id,
    v_intent.resource_id,
    v_booking_id,
    tstzrange(v_intent.starts_at, v_intent.ends_at + v_buffer, '[)'),
    true
  );

  update public.booking_intents set status = 'consumed' where id = v_intent.id;

  insert into public.booking_events (workspace_id, booking_id, kind, detail)
  values (v_intent.workspace_id, v_booking_id, 'confirmed', v_intent.channel::text);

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

create or replace function public.daymark_cancel_booking(
  p_workspace_id uuid,
  p_booking_id uuid,
  p_actor_key text,
  p_idempotency_key text
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_booking public.bookings%rowtype;
  v_existing jsonb;
  v_active integer;
begin
  select result into v_existing
  from public.idempotency_keys
  where workspace_id = p_workspace_id
    and actor_key = p_actor_key
    and operation = 'cancel_booking'
    and idempotency_key = p_idempotency_key;
  if v_existing is not null then
    return v_existing;
  end if;

  select * into v_booking from public.bookings
  where id = p_booking_id and workspace_id = p_workspace_id
  for update;
  if not found then
    raise exception 'booking_not_found';
  end if;

  if v_booking.status <> 'cancelled' then
    update public.bookings
      set status = 'cancelled', cancelled_at = now(), version = version + 1
      where id = v_booking.id;
    update public.occupancy set active = false where booking_id = v_booking.id and active;
    insert into public.booking_events (workspace_id, booking_id, kind, detail)
    values (p_workspace_id, p_booking_id, 'cancelled', '');
    update public.outbox_jobs
      set status = 'cancelled'
      where entity_id = p_booking_id and status in ('queued', 'failed', 'leased');
    insert into public.outbox_jobs (workspace_id, kind, entity_type, entity_id, revision, dedupe_key, payload)
    values (
      p_workspace_id, 'calendar_cancel', 'booking', p_booking_id, v_booking.version + 1,
      p_workspace_id::text || ':' || p_booking_id::text || ':' || (v_booking.version + 1)::text || ':calendar_cancel',
      jsonb_build_object('booking_id', p_booking_id)
    );
    insert into public.outbox_jobs (workspace_id, kind, entity_type, entity_id, revision, dedupe_key, payload)
    values (
      p_workspace_id, 'crm_cancel', 'booking', p_booking_id, v_booking.version + 1,
      p_workspace_id::text || ':' || p_booking_id::text || ':' || (v_booking.version + 1)::text || ':crm_cancel',
      jsonb_build_object('booking_id', p_booking_id)
    );

    select count(*) into v_active
    from public.bookings
    where lead_id = v_booking.lead_id and status in ('confirmed', 'pending_calendar', 'processing');
    if v_active = 0 then
      update public.leads set stage = 'Follow-up', last_activity_at = now() where id = v_booking.lead_id;
    end if;
  end if;

  v_existing := jsonb_build_object('booking_id', p_booking_id, 'status', 'cancelled');
  insert into public.idempotency_keys (workspace_id, actor_key, operation, idempotency_key, fingerprint, result)
  values (p_workspace_id, p_actor_key, 'cancel_booking', p_idempotency_key, p_booking_id::text, v_existing)
  on conflict do nothing;
  return v_existing;
end;
$$;

create or replace function public.daymark_reschedule_booking(
  p_workspace_id uuid,
  p_booking_id uuid,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_local_date date,
  p_local_time time,
  p_timezone text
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
  if not found or v_booking.status = 'cancelled' then
    raise exception 'booking_not_found';
  end if;

  select * into v_settings from public.schedule_settings where workspace_id = p_workspace_id for update;
  v_buffer := make_interval(mins => v_settings.buffer_minutes);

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
        version = version + 1,
        status = 'confirmed'
    where id = v_booking.id;

  insert into public.booking_events (workspace_id, booking_id, kind, detail)
  values (p_workspace_id, p_booking_id, 'rescheduled', '');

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

  return jsonb_build_object('booking_id', p_booking_id, 'status', 'confirmed');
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
    where status in ('queued', 'failed')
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

create or replace function public.daymark_rate_limit(p_key text, p_limit integer, p_window_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_count integer;
begin
  insert into public.rate_limit_buckets (bucket_key, window_started_at, count)
  values (p_key, now(), 1)
  on conflict (bucket_key) do update
    set count = case
      when public.rate_limit_buckets.window_started_at <= now() - make_interval(secs => p_window_seconds) then 1
      else public.rate_limit_buckets.count + 1
    end,
    window_started_at = case
      when public.rate_limit_buckets.window_started_at <= now() - make_interval(secs => p_window_seconds) then now()
      else public.rate_limit_buckets.window_started_at
    end
  returning count into v_count;
  return v_count <= p_limit;
end;
$$;

revoke all on function public.daymark_create_workspace(uuid, text, text, text, text, integer, public.meeting_type, boolean[], time, time) from public, anon, authenticated;
revoke all on function public.daymark_confirm_booking(uuid, text, text, text, text, text, text, boolean) from public, anon, authenticated;
revoke all on function public.daymark_cancel_booking(uuid, uuid, text, text) from public, anon, authenticated;
revoke all on function public.daymark_reschedule_booking(uuid, uuid, timestamptz, timestamptz, date, time, text) from public, anon, authenticated;
revoke all on function public.daymark_claim_jobs(integer, integer) from public, anon, authenticated;
revoke all on function public.daymark_rate_limit(text, integer, integer) from public, anon, authenticated;

grant execute on function public.daymark_create_workspace(uuid, text, text, text, text, integer, public.meeting_type, boolean[], time, time) to service_role;
grant execute on function public.daymark_confirm_booking(uuid, text, text, text, text, text, text, boolean) to service_role;
grant execute on function public.daymark_cancel_booking(uuid, uuid, text, text) to service_role;
grant execute on function public.daymark_reschedule_booking(uuid, uuid, timestamptz, timestamptz, date, time, text) to service_role;
grant execute on function public.daymark_claim_jobs(integer, integer) to service_role;
grant execute on function public.daymark_rate_limit(text, integer, integer) to service_role;
