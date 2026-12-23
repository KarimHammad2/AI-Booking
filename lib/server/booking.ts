import { createAdminClient } from '@/lib/supabase/admin'
import { DaymarkError, mapDatabaseError } from '@/lib/server/errors'
import { fingerprint, hashToken, randomToken, tokensMatch } from '@/lib/server/crypto'
import { assertSlotOpen, type Channel } from '@/lib/server/scheduling'
import { googleRequired } from '@/lib/server/google'
import { formatInZone } from '@/lib/server/time'
import { runWorker } from '@/lib/server/worker'
import { normalizeWidgetConfig, validateAnswers, type WidgetAnswer } from '@/lib/widget-config'
import type { Json } from '@/lib/database.types'
import { recordServerEvent } from '@/lib/server/analytics'

async function drainOutbox() {
  try {
    await runWorker(20)
    await runWorker(20)
  } catch {
    // Remaining jobs stay queued for the scheduled worker.
  }
}

type PrepareInput = {
  workspaceId: string
  serviceId: string
  startsAt: string
  channel: Channel
  transport: string
  sessionId: string
  name?: string
  email?: string
  phone?: string
  answers?: Record<string, unknown>
  analyticsSessionId?: string
  agentRunId?: string
  verifiedClientId?: string
  probe?: boolean
}

function sourceFor(channel: Channel) {
  if (channel === 'ai') return 'AI agent' as const
  if (channel === 'staff') return 'Manual' as const
  if (channel === 'unknown') return 'Unknown' as const
  return 'Website' as const
}

export async function prepareBooking(input: PrepareInput) {
  if (input.probe) throw new DaymarkError('forbidden', 'Verification checks cannot prepare a booking.')
  const slot = await assertSlotOpen({
    workspaceId: input.workspaceId,
    serviceId: input.serviceId,
    startsAt: input.startsAt,
    channel: input.channel,
    transport: input.transport,
  })
  const admin = createAdminClient()
  const stored = await resolveAnswers(input.workspaceId, input.channel, {
    name: input.name,
    email: input.email,
    phone: input.phone,
    answers: input.answers,
  }, { requireCustom: input.channel === 'website' && input.transport === 'widget' })
  const approval = randomToken()
  const status = randomToken()
  const { data, error } = await admin.from('booking_intents').insert({
    workspace_id: input.workspaceId,
    service_id: input.serviceId,
    resource_id: slot.service.resource_id,
    starts_at: slot.start,
    ends_at: slot.end,
    timezone: slot.timezone,
    local_date: slot.local_date,
    local_time: slot.local_time,
    contact_name: stored.name ?? input.name ?? null,
    contact_email: stored.email ?? input.email ?? null,
    contact_phone: stored.phone ?? input.phone ?? null,
    answers: stored.answers as unknown as Json,
    channel: sourceFor(input.channel),
    transport: input.transport,
    session_id: input.sessionId,
    analytics_session_id: input.analyticsSessionId ?? null,
    agent_run_id: input.agentRunId ?? null,
    verified_client_id: input.verifiedClientId ?? null,
    schedule_revision: slot.revision,
    status: 'pending_approval',
    approval_token_hash: hashToken(approval),
    status_token_hash: hashToken(status),
    expires_at: new Date(Date.now() + 15 * 60_000).toISOString(),
  }).select('id, expires_at, local_date, local_time, timezone').single()
  if (error || !data) throw new DaymarkError('validation_error', 'Could not prepare this booking.')
  const { data: workspace } = await admin.from('workspaces').select('name, location, slug').eq('id', input.workspaceId).single()
  return {
    intent_id: data.id,
    expires_at: data.expires_at,
    approval_token: approval,
    status_token: status,
    review_path: `/approve/${approval}`,
    summary: {
      business: workspace?.name,
      location: slot.service.location || workspace?.location,
      service: slot.service.name,
      duration_minutes: slot.service.duration_minutes,
      date: data.local_date,
      time: String(data.local_time).slice(0, 5),
      timezone: data.timezone,
      share: ['name', 'email', 'phone'],
    },
  }
}

export async function confirmBooking(input: {
  intentId: string
  approvalToken: string
  actorKey: string
  idempotencyKey: string
  name?: string
  email?: string
  phone?: string
  answers?: Record<string, unknown>
}) {
  const admin = createAdminClient()
  const { data: intent } = await admin.from('booking_intents').select('*').eq('id', input.intentId).maybeSingle()
  if (!intent) throw new DaymarkError('not_found', 'This booking review was not found.')
  if (!tokensMatch(input.approvalToken, intent.approval_token_hash)) {
    throw new DaymarkError('approval_required', 'Customer approval is required.')
  }
  if (intent.status === 'consumed') {
    const { data: existing } = await admin.from('bookings').select('id, status, public_reference').eq('intent_id', intent.id).maybeSingle()
    if (!existing) throw new DaymarkError('intent_consumed', 'This booking review has already been used.')
    await drainOutbox()
    return { booking_id: existing.id, status: existing.status, public_reference: existing.public_reference, receipt_token: randomToken(), status_token: null }
  }
  const channel: Channel = intent.channel === 'AI agent' ? 'ai' : intent.channel === 'Manual' ? 'staff' : intent.channel === 'Unknown' ? 'unknown' : 'website'
  if (input.name || input.email || input.phone || input.answers) {
    const stored = await resolveAnswers(intent.workspace_id, channel, {
      name: input.name ?? intent.contact_name ?? '',
      email: input.email ?? intent.contact_email ?? '',
      phone: input.phone ?? intent.contact_phone ?? '',
      answers: input.answers ?? answersRecord(intent.answers),
    }, { requireCustom: channel !== 'staff' })
    await admin.from('booking_intents').update({
      contact_name: stored.name ?? intent.contact_name,
      contact_email: stored.email ?? intent.contact_email,
      contact_phone: stored.phone ?? intent.contact_phone,
      answers: stored.answers as unknown as Json,
    }).eq('id', intent.id)
  } else if (channel !== 'staff') {
    await resolveAnswers(intent.workspace_id, channel, {
      name: intent.contact_name ?? '',
      email: intent.contact_email ?? '',
      phone: intent.contact_phone ?? '',
      answers: answersRecord(intent.answers),
    }, { requireCustom: true })
  }
  await assertSlotOpen({
    workspaceId: intent.workspace_id,
    serviceId: intent.service_id,
    startsAt: intent.starts_at,
    channel,
    transport: intent.transport,
  })
  const requireCalendar = await googleRequired(intent.workspace_id)
  const receipt = randomToken()
  const reference = `DM-${Math.floor(100000 + Math.random() * 900000)}`
  const { data, error } = await admin.rpc('daymark_confirm_booking', {
    p_intent_id: intent.id,
    p_approval_token_hash: hashToken(input.approvalToken),
    p_actor_key: input.actorKey,
    p_idempotency_key: input.idempotencyKey,
    p_fingerprint: fingerprint({ intentId: intent.id, approval: hashToken(input.approvalToken) }),
    p_receipt_token_hash: hashToken(receipt),
    p_public_reference: reference,
    p_require_calendar: requireCalendar,
  })
  if (error) throw mapDatabaseError(error)
  const result = data as { booking_id: string; status: string; public_reference: string }
  await recordServerEvent({
    workspaceId: intent.workspace_id,
    name: result.status === 'pending_calendar' ? 'booking_pending' : 'booking_confirmed',
    eventId: `${result.booking_id}:${result.status === 'pending_calendar' ? 'booking_pending' : 'booking_confirmed'}`,
    sessionId: intent.analytics_session_id,
    journeyId: intent.agent_run_id,
    serviceId: intent.service_id,
    transport: intent.transport,
  })
  if (intent.agent_run_id) {
    const admin = createAdminClient()
    await admin.from('agent_runs').update({
      outcome: result.status === 'pending_calendar' ? 'approved' : 'confirmed',
      booking_id: result.booking_id,
      intent_id: intent.id,
      customer_name: intent.contact_name,
      service_id: intent.service_id,
      last_seen_at: new Date().toISOString(),
    }).eq('workspace_id', intent.workspace_id).eq('run_id', intent.agent_run_id)
  }
  await drainOutbox()
  return { ...result, receipt_token: receipt, status_token: null }
}

export async function confirmIntentByApprovalToken(token: string, idempotencyKey: string, contact?: { name: string; email: string; phone?: string; answers?: Record<string, unknown> }) {
  const admin = createAdminClient()
  const { data: intent } = await admin.from('booking_intents').select('*').eq('approval_token_hash', hashToken(token)).maybeSingle()
  if (!intent) throw new DaymarkError('not_found', 'This approval link is not valid.')
  return confirmBooking({
    intentId: intent.id,
    approvalToken: token,
    actorKey: `approval:${intent.session_id}`,
    idempotencyKey,
    name: contact?.name,
    email: contact?.email,
    phone: contact?.phone,
    answers: contact?.answers,
  })
}

function answersRecord(value: unknown): Record<string, unknown> {
  if (!Array.isArray(value)) return {}
  const next: Record<string, unknown> = {}
  for (const item of value) {
    if (item && typeof item === 'object' && 'fieldId' in item) {
      next[String((item as WidgetAnswer).fieldId)] = (item as WidgetAnswer).value
    }
  }
  return next
}

async function resolveAnswers(
  workspaceId: string,
  channel: Channel,
  input: { name?: string | null; email?: string | null; phone?: string | null; answers?: Record<string, unknown> },
  options: { requireCustom: boolean },
) {
  const admin = createAdminClient()
  const { data: widget } = await admin.from('widget_settings').select('heading, button_label, accent, show_service_details, show_branding, config').eq('workspace_id', workspaceId).maybeSingle()
  const config = normalizeWidgetConfig(widget?.config, widget ?? undefined)
  const raw = {
    name: input.name ?? '',
    email: input.email ?? '',
    phone: input.phone ?? '',
    ...(input.answers ?? {}),
  }
  if (channel === 'staff' || channel === 'unknown') {
    return { name: String(input.name ?? '').trim(), email: String(input.email ?? '').trim(), phone: String(input.phone ?? '').trim(), answers: [] as WidgetAnswer[] }
  }
  if (!options.requireCustom && (!input.name || !input.email)) {
    return { name: input.name ?? null, email: input.email ?? null, phone: input.phone ?? null, answers: [] as WidgetAnswer[] }
  }
  const checked = validateAnswers(config, raw, { requireCustom: options.requireCustom })
  if (!checked.ok) throw new DaymarkError('validation_error', checked.message)
  return checked
}

export async function cancelBooking(workspaceId: string, bookingId: string, actorKey: string, idempotencyKey: string) {
  const admin = createAdminClient()
  const { data, error } = await admin.rpc('daymark_cancel_booking', {
    p_workspace_id: workspaceId,
    p_booking_id: bookingId,
    p_actor_key: actorKey,
    p_idempotency_key: idempotencyKey,
  })
  if (error) throw mapDatabaseError(error)
  const { data: cancelled } = await admin.from('bookings').select('workspace_id, analytics_session_id, agent_run_id, service_id, transport').eq('id', bookingId).maybeSingle()
  if (cancelled) {
    await recordServerEvent({
      workspaceId: cancelled.workspace_id,
      name: 'booking_cancelled',
      eventId: `${bookingId}:booking_cancelled`,
      sessionId: cancelled.analytics_session_id,
      journeyId: cancelled.agent_run_id,
      serviceId: cancelled.service_id,
      transport: cancelled.transport,
    })
  }
  await drainOutbox()
  return data
}

export async function rescheduleBooking(workspaceId: string, bookingId: string, startsAt: string) {
  const admin = createAdminClient()
  const { data: booking } = await admin.from('bookings').select('*').eq('id', bookingId).eq('workspace_id', workspaceId).maybeSingle()
  if (!booking) throw new DaymarkError('not_found', 'Booking not found.')
  const slot = await assertSlotOpen({
    workspaceId,
    serviceId: booking.service_id,
    startsAt,
    channel: 'staff',
    ignoreBookingId: bookingId,
  })
  const requireCalendar = await googleRequired(workspaceId)
  const { data, error } = await admin.rpc('daymark_reschedule_booking', {
    p_workspace_id: workspaceId,
    p_booking_id: bookingId,
    p_starts_at: slot.start,
    p_ends_at: slot.end,
    p_local_date: slot.local_date,
    p_local_time: slot.local_time,
    p_timezone: slot.timezone,
    p_require_calendar: requireCalendar,
  })
  if (error) throw mapDatabaseError(error)
  await drainOutbox()
  return data
}

export async function bookingStatus(intentId: string, statusToken: string) {
  const admin = createAdminClient()
  const { data: intent } = await admin.from('booking_intents').select('*').eq('id', intentId).eq('status_token_hash', hashToken(statusToken)).maybeSingle()
  if (!intent) throw new DaymarkError('not_found', 'This status handle is not valid.')
  const { data: booking } = await admin.from('bookings').select('public_reference, status, local_date, local_time, timezone, service_name').eq('intent_id', intent.id).maybeSingle()
  return {
    intent_status: intent.status,
    booking: booking ? {
      reference: booking.public_reference,
      status: booking.status,
      date: booking.local_date,
      time: String(booking.local_time).slice(0, 5),
      timezone: booking.timezone,
      service: booking.service_name,
    } : null,
  }
}

export async function declineIntentByApprovalToken(token: string) {
  const admin = createAdminClient()
  const { data: intent } = await admin.from('booking_intents').select('id, approval_token_hash, workspace_id, analytics_session_id, agent_run_id, transport').eq('approval_token_hash', hashToken(token)).maybeSingle()
  if (!intent) throw new DaymarkError('not_found', 'This approval link is not valid.')
  const { data, error } = await admin.rpc('daymark_decline_intent', {
    p_intent_id: intent.id,
    p_approval_token_hash: hashToken(token),
  })
  if (error) throw mapDatabaseError(error)
  await recordServerEvent({
    workspaceId: intent.workspace_id,
    name: 'approval_declined',
    eventId: `${intent.id}:approval_declined`,
    sessionId: intent.analytics_session_id,
    journeyId: intent.agent_run_id,
    transport: intent.transport,
  })
  if (intent.agent_run_id) {
    await admin.from('agent_runs').update({ outcome: 'declined', intent_id: intent.id, last_seen_at: new Date().toISOString() }).eq('workspace_id', intent.workspace_id).eq('run_id', intent.agent_run_id)
  }
  return data
}

export async function markBookingOutcome(workspaceId: string, bookingId: string, outcome: 'completed' | 'no_show') {
  const admin = createAdminClient()
  const { data, error } = await admin.rpc('daymark_mark_booking_outcome', {
    p_workspace_id: workspaceId,
    p_booking_id: bookingId,
    p_outcome: outcome,
  })
  if (error) throw mapDatabaseError(error)
  await recordServerEvent({
    workspaceId,
    name: outcome === 'completed' ? 'booking_completed' : 'booking_no_show',
    eventId: `${bookingId}:${outcome}`,
  })
  return data
}

export function localLabel(startsAt: string, timeZone: string) {
  return formatInZone(new Date(startsAt), timeZone)
}
