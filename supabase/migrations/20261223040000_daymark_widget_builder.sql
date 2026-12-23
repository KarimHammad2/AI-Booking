-- Widget builder: design config, custom answers, media and installation sightings.

alter table public.widget_settings
  add column if not exists config jsonb not null default '{}'::jsonb,
  add column if not exists last_seen_at timestamptz,
  add column if not exists last_seen_origin text;

alter table public.booking_intents
  add column if not exists answers jsonb not null default '[]'::jsonb;

alter table public.bookings
  add column if not exists answers jsonb not null default '[]'::jsonb;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'widget-media',
  'widget-media',
  true,
  4194304,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists widget_media_public_read on storage.objects;
create policy widget_media_public_read
on storage.objects
for select
to public
using (bucket_id = 'widget-media');

drop policy if exists widget_media_owner_insert on storage.objects;
create policy widget_media_owner_insert
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'widget-media'
  and private.is_owner(((storage.foldername(name))[1])::uuid)
);

drop policy if exists widget_media_owner_update on storage.objects;
create policy widget_media_owner_update
on storage.objects
for update
to authenticated
using (
  bucket_id = 'widget-media'
  and private.is_owner(((storage.foldername(name))[1])::uuid)
)
with check (
  bucket_id = 'widget-media'
  and private.is_owner(((storage.foldername(name))[1])::uuid)
);

drop policy if exists widget_media_owner_delete on storage.objects;
create policy widget_media_owner_delete
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'widget-media'
  and private.is_owner(((storage.foldername(name))[1])::uuid)
);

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
    receipt_token_hash, calendar_state, crm_state, answers
  ) values (
    v_intent.workspace_id, v_intent.resource_id, v_intent.service_id, v_lead_id, v_intent.id, p_public_reference,
    v_intent.contact_name, v_intent.contact_email, coalesce(v_intent.contact_phone, ''),
    v_service.name, v_service.duration_minutes, v_service.location,
    v_intent.starts_at, v_intent.ends_at, v_intent.timezone, v_intent.local_date, v_intent.local_time,
    v_intent.channel, v_intent.transport, v_status, p_receipt_token_hash,
    case when p_require_calendar then 'pending' else 'not_required' end,
    'queued',
    coalesce(v_intent.answers, '[]'::jsonb)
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

revoke all on function public.daymark_confirm_booking(uuid, text, text, text, text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.daymark_confirm_booking(uuid, text, text, text, text, text, text, boolean) to service_role;
