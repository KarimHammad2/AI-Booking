import { createAdminClient } from '@/lib/supabase/admin'
import { DaymarkError } from '@/lib/server/errors'
import { appOrigin } from '@/lib/server/http'
import { browserFamily, classifyReferrer, deviceClass, safePath, safeToken } from '@/lib/server/referrers'
import type { Json } from '@/lib/database.types'

const BROWSER_EVENTS = new Set(['page_view', 'widget_impression', 'widget_opened', 'service_selected', 'slot_selected', 'review_viewed'])
const SERVER_EVENTS = new Set([
  'availability_checked', 'no_slots_returned', 'intent_prepared', 'approval_requested', 'approval_received',
  'approval_declined', 'intent_expired', 'slot_taken', 'enquiry_created', 'lead_created', 'booking_pending',
  'booking_confirmed', 'booking_rescheduled', 'booking_cancelled', 'booking_completed', 'booking_no_show', 'server_fetch',
])

export type IngestEvent = {
  event_id: string
  name: string
  event_time?: string
  session_id?: string
  visitor_id?: string
  flow_id?: string
  path?: string
  referrer?: string
  utm_source?: string
  utm_medium?: string
  utm_campaign?: string
  width?: number
  service_id?: string
  transport?: string
}

function originAllowed(origin: string | null, allowed: string[], currentAppOrigin: string) {
  if (!origin) return false
  if (origin === currentAppOrigin || origin.startsWith('http://localhost') || origin.startsWith('http://127.0.0.1')) return true
  if (allowed.length === 0) return true
  return allowed.some(item => item === origin || item === '*')
}

export async function ensureInstallation(workspaceId: string) {
  const admin = createAdminClient()
  const { data: existing } = await admin.from('tracking_installations').select('*').eq('workspace_id', workspaceId).maybeSingle()
  if (existing) return existing
  const { data: widget } = await admin.from('widget_settings').select('public_installation_id, allowed_origins').eq('workspace_id', workspaceId).single()
  const { data, error } = await admin.from('tracking_installations').insert({
    workspace_id: workspaceId,
    public_id: widget!.public_installation_id,
    allowed_origins: widget!.allowed_origins ?? [],
  }).select('*').single()
  if (error || !data) throw new DaymarkError('validation_error', 'Could not load tracking installation.')
  await admin.from('analytics_settings').upsert({ workspace_id: workspaceId })
  return data
}

export async function ingestBrowserBatch(input: {
  publicId: string
  origin: string | null
  events: IngestEvent[]
  consent: 'granted' | 'denied' | 'unknown'
  environment?: 'live' | 'test'
  userAgent?: string | null
  hostPage?: boolean
}) {
  const admin = createAdminClient()
  const { data: installation } = await admin.from('tracking_installations').select('*').eq('public_id', input.publicId).maybeSingle()
  if (!installation || !installation.enabled) throw new DaymarkError('not_found', 'This tracking installation is not available.')
  if (!originAllowed(input.origin, installation.allowed_origins ?? [], appOrigin())) {
    await admin.from('tracking_installations').update({ rejected_batches: installation.rejected_batches + 1 }).eq('id', installation.id)
    throw new DaymarkError('forbidden', 'This origin is not allowed to send analytics.')
  }
  if (input.events.length > 25) throw new DaymarkError('validation_error', 'Too many events in one batch.')
  const environment = input.environment === 'test' ? 'test' : 'live'
  let accepted = 0
  let dropped = 0
  const now = Date.now()

  for (const event of input.events) {
    if (!BROWSER_EVENTS.has(event.name) || !event.event_id || event.event_id.length > 200) {
      dropped += 1
      continue
    }
    if (input.consent !== 'granted' && event.name === 'page_view') {
      dropped += 1
      continue
    }
    const eventTime = event.event_time ? new Date(event.event_time) : new Date()
    if (Number.isNaN(eventTime.getTime()) || Math.abs(now - eventTime.getTime()) > 24 * 60 * 60_000) {
      dropped += 1
      continue
    }
    const classified = classifyReferrer(event.referrer, event.utm_source, event.utm_medium)
    const sessionId = input.consent === 'granted' ? event.session_id ?? null : null
    const visitorId = input.consent === 'granted' ? event.visitor_id ?? null : null
    if (sessionId) {
      const { data: session } = await admin.from('analytics_sessions').select('id, started_at, visitor_id').eq('workspace_id', installation.workspace_id).eq('environment', environment).eq('session_id', sessionId).maybeSingle()
      if (!session) {
        await admin.from('analytics_sessions').insert({
          workspace_id: installation.workspace_id,
          installation_id: installation.id,
          environment,
          visitor_id: visitorId,
          session_id: sessionId,
          started_at: eventTime.toISOString(),
          last_seen_at: eventTime.toISOString(),
          entry_source: classified.source,
          entry_source_kind: classified.kind,
          referrer_host: classified.host,
          landing_path: safePath(event.path),
          campaign: safeToken(event.utm_campaign),
          device_class: deviceClass(event.width),
          browser_family: browserFamily(input.userAgent),
          consent: input.consent,
        })
      } else {
        await admin.from('analytics_sessions').update({
          last_seen_at: eventTime.toISOString(),
          ...(visitorId && !session.visitor_id ? { visitor_id: visitorId } : {}),
        }).eq('id', session.id)
      }
    }
    const { error } = await admin.from('analytics_events').insert({
      workspace_id: installation.workspace_id,
      environment,
      event_id: event.event_id,
      name: event.name,
      evidence: 'browser',
      event_time: eventTime.toISOString(),
      session_id: sessionId,
      flow_id: event.flow_id ?? sessionId,
      service_id: event.service_id ?? null,
      transport: event.transport ?? (input.hostPage ? 'host' : 'widget'),
      metadata: { path: safePath(event.path) } as Json,
    })
    if (!error) accepted += 1
    else if (error.code !== '23505') dropped += 1
  }

  const host = input.origin ? new URL(input.origin).hostname : null
  const domains = new Set(installation.observed_domains ?? [])
  if (host) domains.add(host)
  await admin.from('tracking_installations').update({
    last_event_at: new Date().toISOString(),
    last_host_at: input.hostPage ? new Date().toISOString() : installation.last_host_at,
    last_widget_at: input.hostPage ? installation.last_widget_at : new Date().toISOString(),
    coverage_started_at: installation.coverage_started_at ?? new Date().toISOString(),
    observed_domains: [...domains],
    accepted_batches: installation.accepted_batches + 1,
    dropped_events: installation.dropped_events + dropped,
  }).eq('id', installation.id)

  return { accepted, dropped }
}

export async function recordServerEvent(input: {
  workspaceId: string
  name: string
  eventId: string
  sessionId?: string | null
  journeyId?: string | null
  serviceId?: string | null
  transport?: string | null
  reason?: string | null
  environment?: 'live' | 'test'
  metadata?: Record<string, unknown>
}) {
  if (!SERVER_EVENTS.has(input.name)) return
  try {
    const admin = createAdminClient()
    await admin.from('analytics_events').insert({
      workspace_id: input.workspaceId,
      environment: input.environment ?? 'live',
      event_id: input.eventId,
      name: input.name,
      evidence: 'server',
      event_time: new Date().toISOString(),
      session_id: input.sessionId ?? null,
      journey_id: input.journeyId ?? null,
      service_id: input.serviceId ?? null,
      transport: input.transport ?? null,
      reason: input.reason ?? null,
      metadata: (input.metadata ?? {}) as Json,
    })
  } catch {
    // Optional telemetry must not block booking.
  }
}

export async function recordAgentCall(input: {
  workspaceId: string
  runId: string
  tool: string
  transport: string
  outcome: string
  durationMs: number
  requestId: string
  clientId?: string | null
  clientEvidence?: string
  sessionId?: string | null
  intentId?: string | null
  bookingId?: string | null
  journeyOutcome?: string | null
  environment?: 'live' | 'test'
  probe?: boolean
  serviceId?: string | null
  customerName?: string | null
}) {
  if (input.probe) return
  try {
    const admin = createAdminClient()
    const environment = input.environment ?? 'live'
    const { data: existing } = await admin.from('agent_runs').select('*').eq('workspace_id', input.workspaceId).eq('environment', environment).eq('run_id', input.runId).maybeSingle()
    let run = existing
    if (!run) {
      const inserted = await admin.from('agent_runs').insert({
        workspace_id: input.workspaceId,
        run_id: input.runId,
        client_id: input.clientId ?? null,
        client_evidence: input.clientEvidence ?? 'unknown',
        transport: input.transport,
        session_id: input.sessionId ?? null,
        outcome: input.journeyOutcome ?? (input.tool === 'list_services' ? 'discovery' : null),
        environment,
        probe: false,
        service_id: input.serviceId ?? null,
        booking_channel: input.transport === 'webmcp' || input.transport === 'mcp' ? 'AI agent' : null,
      }).select('*').single()
      run = inserted.data
    } else {
      await admin.from('agent_runs').update({
        last_seen_at: new Date().toISOString(),
        outcome: input.journeyOutcome === undefined ? run.outcome : input.journeyOutcome,
        intent_id: input.intentId ?? run.intent_id,
        booking_id: input.bookingId ?? run.booking_id,
        client_id: input.clientId ?? run.client_id,
        client_evidence: input.clientEvidence ?? run.client_evidence,
        service_id: input.serviceId ?? run.service_id,
        customer_name: input.customerName ?? run.customer_name,
      }).eq('id', run.id)
    }
    if (!run) return
    await admin.from('agent_calls').insert({
      workspace_id: input.workspaceId,
      run_id: run.id,
      tool: input.tool,
      transport: input.transport,
      duration_ms: input.durationMs,
      outcome: input.outcome,
      request_id: input.requestId,
    })
  } catch {
    // Optional telemetry must not block booking.
  }
}

export async function loadReport(workspaceId: string, from: string, to: string, environment = 'live') {
  const admin = createAdminClient()
  const { data, error } = await admin.rpc('daymark_report_period', {
    p_workspace_id: workspaceId,
    p_from: from,
    p_to: to,
    p_environment: environment,
  })
  if (error) throw new DaymarkError('validation_error', 'Could not load this report.')
  return data
}

export function csvEscape(value: string) {
  const guarded = /^[=+\-@]/.test(value) ? `'${value}` : value
  return `"${guarded.replace(/"/g, '""')}"`
}
