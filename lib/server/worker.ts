import { createAdminClient } from '@/lib/supabase/admin'
import { ensureDaymarkCalendar, googleConfigured, googleEventId, refreshGoogle } from '@/lib/server/google'
import { googleApiBase } from '@/lib/server/credentials'
import { cancelGhlAppointment, createGhlAppointment, ghlConfigured, upsertGhlContact } from '@/lib/server/gohighlevel'

type Job = {
  id: string
  workspace_id: string
  kind: string
  entity_id: string
  entity_type: string
  attempts: number
}

async function markBooking(bookingId: string, patch: { calendar_state?: string; crm_state?: string; status?: 'pending_calendar' | 'confirmed' | 'cancelled' | 'failed' | 'processing' | 'completed' | 'no_show'; confirmed_at?: string | null }) {
  const admin = createAdminClient()
  await admin.from('bookings').update(patch).eq('id', bookingId)
}

async function mapping(connectionId: string, entityType: string, entityId: string) {
  const admin = createAdminClient()
  const { data } = await admin.from('provider_mappings').select('provider_id').eq('connection_id', connectionId).eq('entity_type', entityType).eq('entity_id', entityId).maybeSingle()
  return data?.provider_id ?? null
}

async function saveMapping(workspaceId: string, connectionId: string, entityType: string, entityId: string, providerId: string) {
  const admin = createAdminClient()
  await admin.from('provider_mappings').upsert({
    workspace_id: workspaceId,
    connection_id: connectionId,
    entity_type: entityType,
    entity_id: entityId,
    provider_id: providerId,
  }, { onConflict: 'connection_id,entity_type,entity_id' })
}

async function queueCrm(booking: { id: string; workspace_id: string; version?: number | null }) {
  const admin = createAdminClient()
  const revision = booking.version ?? 1
  await admin.from('outbox_jobs').upsert({
    workspace_id: booking.workspace_id,
    kind: 'crm_sync_booking',
    entity_type: 'booking',
    entity_id: booking.id,
    revision,
    dedupe_key: `${booking.workspace_id}:${booking.id}:${revision}:crm_sync_booking`,
    payload: { booking_id: booking.id },
  }, { onConflict: 'dedupe_key', ignoreDuplicates: true })
}

async function finish(job: Job, status: 'succeeded' | 'failed' | 'needs_review', error?: string) {
  const admin = createAdminClient()
  const delay = Math.min(60_000 * 2 ** Math.max(job.attempts - 1, 0), 30 * 60_000)
  await admin.from('outbox_jobs').update({
    status,
    last_error: error ?? null,
    lease_until: null,
    run_after: status === 'failed' ? new Date(Date.now() + delay).toISOString() : new Date().toISOString(),
  }).eq('id', job.id)
}

async function logActivity(workspaceId: string, kind: string, outcome: string, detail: string) {
  const admin = createAdminClient()
  await admin.from('activity_log').insert({ workspace_id: workspaceId, kind, outcome, detail })
}

async function processJob(job: Job) {
  const admin = createAdminClient()
  const { data: booking } = job.entity_type === 'booking'
    ? await admin.from('bookings').select('*').eq('id', job.entity_id).maybeSingle()
    : { data: null }

  if (job.kind.startsWith('calendar_')) {
    if (!booking) {
      await finish(job, 'succeeded')
      return
    }
    if (booking.status === 'cancelled' && job.kind !== 'calendar_cancel') {
      await finish(job, 'succeeded')
      return
    }
    const { data: connection } = await admin.from('connections').select('*').eq('workspace_id', job.workspace_id).eq('provider', 'google').maybeSingle()
    if (!connection || connection.status !== 'connected') {
      await markBooking(booking.id, { calendar_state: 'not_required', status: booking.status === 'pending_calendar' ? 'confirmed' : booking.status, confirmed_at: booking.confirmed_at ?? new Date().toISOString() })
      await finish(job, 'succeeded')
      if (job.kind === 'calendar_create' || job.kind === 'calendar_update') await queueCrm(booking)
      return
    }
    if (!googleConfigured()) {
      await finish(job, 'needs_review', 'Google Calendar is connected but the selected calendar is unavailable.')
      return
    }
    const current = await refreshGoogle(job.workspace_id)
    if (!current) {
      await finish(job, 'needs_review', 'Google Calendar needs to be reconnected.')
      return
    }
    let writeCalendar: { id: string; name: string } | null = null
    try {
      writeCalendar = await ensureDaymarkCalendar(job.workspace_id)
    } catch {
      writeCalendar = null
    }
    if (!writeCalendar) {
      await finish(job, 'needs_review', 'Google Calendar is connected but the Daymark calendar is unavailable.')
      return
    }
    const eventId = (await mapping(connection.id, 'booking', booking.id)) || googleEventId(booking.id)
    if (job.kind === 'calendar_cancel') {
      await fetch(`${googleApiBase()}/calendar/v3/calendars/${encodeURIComponent(writeCalendar.id)}/events/${eventId}`, {
        method: 'DELETE',
        headers: { authorization: `Bearer ${current.tokens.access_token}` },
      })
      await markBooking(booking.id, { calendar_state: 'synced' })
      await logActivity(job.workspace_id, 'calendar_cancel', 'ok', `Calendar event removed · ${booking.public_reference}`)
      await finish(job, 'succeeded')
      return
    }
    const start = booking.pending_starts_at ?? booking.starts_at
    const end = booking.pending_ends_at ?? booking.ends_at
    const method = job.kind === 'calendar_update' ? 'PATCH' : 'POST'
    const url = job.kind === 'calendar_update'
      ? `${googleApiBase()}/calendar/v3/calendars/${encodeURIComponent(writeCalendar.id)}/events/${eventId}`
      : `${googleApiBase()}/calendar/v3/calendars/${encodeURIComponent(writeCalendar.id)}/events`
    const response = await fetch(url, {
      method,
      headers: { authorization: `Bearer ${current.tokens.access_token}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        id: job.kind === 'calendar_create' ? eventId : undefined,
        summary: `${booking.service_name} · ${booking.contact_name}`,
        start: { dateTime: start, timeZone: booking.pending_timezone ?? booking.timezone },
        end: { dateTime: end, timeZone: booking.pending_timezone ?? booking.timezone },
        description: `Daymark booking ${booking.public_reference}`,
      }),
    })
    if (response.status === 409 && job.kind === 'calendar_create') {
      const existing = await fetch(`${googleApiBase()}/calendar/v3/calendars/${encodeURIComponent(writeCalendar.id)}/events/${eventId}`, {
        headers: { authorization: `Bearer ${current.tokens.access_token}` },
      })
      if (!existing.ok) {
        await finish(job, 'needs_review', 'Google event could not be verified after a duplicate response.')
        return
      }
    } else if (!response.ok) {
      await finish(job, job.attempts >= 8 ? 'needs_review' : 'failed', 'Google Calendar write failed.')
      return
    }
    await saveMapping(job.workspace_id, connection.id, 'booking', booking.id, eventId)
    if (booking.pending_starts_at) {
      await admin.rpc('daymark_apply_pending_move', { p_booking_id: booking.id })
    } else {
      await markBooking(booking.id, {
        calendar_state: 'synced',
        status: booking.status === 'pending_calendar' ? 'confirmed' : booking.status,
        confirmed_at: booking.confirmed_at ?? new Date().toISOString(),
      })
      if (booking.status === 'pending_calendar') {
        await admin.from('booking_events').insert({ workspace_id: job.workspace_id, booking_id: booking.id, kind: 'confirmed', detail: booking.source })
      }
    }
    await admin.from('connections').update({ last_sync_at: new Date().toISOString(), last_error: null }).eq('id', connection.id)
    await logActivity(job.workspace_id, job.kind, 'ok', `Calendar updated · ${booking.public_reference}`)
    await finish(job, 'succeeded')
    if (job.kind === 'calendar_create' || job.kind === 'calendar_update') await queueCrm(booking)
    return
  }

  if (job.kind.startsWith('crm_')) {
    const { data: connection } = await admin.from('connections').select('*').eq('workspace_id', job.workspace_id).eq('provider', 'gohighlevel').maybeSingle()
    if (!ghlConfigured() || connection?.status !== 'connected') {
      if (booking) await markBooking(booking.id, { crm_state: 'not_required' })
      await finish(job, 'succeeded')
      return
    }
    if (job.kind === 'crm_enquiry') {
      const { data: lead } = await admin.from('leads').select('*').eq('id', job.entity_id).maybeSingle()
      if (!lead) {
        await finish(job, 'succeeded')
        return
      }
      const contact = await upsertGhlContact(job.workspace_id, { name: lead.name, email: lead.email, phone: lead.phone })
      if (contact.status !== 'ok') {
        await finish(job, job.attempts >= 8 ? 'needs_review' : 'failed', contact.status === 'needs_connection' ? 'GoHighLevel needs connection.' : contact.message)
        return
      }
      await saveMapping(job.workspace_id, connection.id, 'lead', lead.id, contact.contactId)
      await admin.from('leads').update({ crm_state: 'synced' }).eq('id', lead.id)
      await finish(job, 'succeeded')
      return
    }
    if (!booking) {
      await finish(job, 'succeeded')
      return
    }
    const contact = await upsertGhlContact(job.workspace_id, { name: booking.contact_name, email: booking.contact_email, phone: booking.contact_phone })
    if (contact.status !== 'ok') {
      await finish(job, job.attempts >= 8 ? 'needs_review' : 'failed', contact.status === 'needs_connection' ? 'GoHighLevel needs connection.' : contact.message)
      return
    }
    await saveMapping(job.workspace_id, connection.id, 'lead', booking.lead_id, contact.contactId)
    const existingAppointment = await mapping(connection.id, 'appointment', booking.id)
    if (job.kind === 'crm_cancel') {
      if (existingAppointment) {
        const cancelled = await cancelGhlAppointment(job.workspace_id, existingAppointment)
        if (cancelled.status !== 'ok') {
          await finish(job, job.attempts >= 8 ? 'needs_review' : 'failed', cancelled.status === 'needs_connection' ? 'GoHighLevel needs connection.' : cancelled.message)
          return
        }
      }
      await markBooking(booking.id, { crm_state: 'synced' })
      await finish(job, 'succeeded')
      return
    }
    const appointment = await createGhlAppointment(job.workspace_id, {
      contactId: contact.contactId,
      start: booking.pending_starts_at ?? booking.starts_at,
      end: booking.pending_ends_at ?? booking.ends_at,
      title: `${booking.service_name} · ${booking.public_reference}`,
      appointmentId: existingAppointment ?? undefined,
    })
    if (appointment.status !== 'ok') {
      await finish(job, job.attempts >= 8 ? 'needs_review' : 'failed', appointment.status === 'needs_connection' ? 'GoHighLevel calendar is not selected.' : appointment.message)
      return
    }
    if (appointment.appointmentId) await saveMapping(job.workspace_id, connection.id, 'appointment', booking.id, appointment.appointmentId)
    await markBooking(booking.id, { crm_state: 'synced' })
    await admin.from('connections').update({ last_sync_at: new Date().toISOString(), last_error: null }).eq('id', connection.id)
    await logActivity(job.workspace_id, job.kind, 'ok', `CRM updated · ${booking.public_reference}`)
    await finish(job, 'succeeded')
  }
}

export async function runWorker(limit = 10) {
  const admin = createAdminClient()
  const { data, error } = await admin.rpc('daymark_claim_jobs', { p_limit: limit, p_lease_seconds: 30 })
  if (error) throw error
  const jobs = (data ?? []) as Job[]
  for (const job of jobs) {
    try {
      await processJob(job)
    } catch (error) {
      await finish(job, job.attempts >= 8 ? 'needs_review' : 'failed', error instanceof Error ? error.message : 'Worker failed.')
    }
  }
  return { claimed: jobs.length }
}
