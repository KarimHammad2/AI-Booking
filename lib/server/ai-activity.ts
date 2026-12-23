import { createAdminClient } from '@/lib/supabase/admin'
import { DaymarkError } from '@/lib/server/errors'

function redact(value: string | null | undefined) {
  if (!value) return null
  if (value.includes('@')) return '[redacted email]'
  if (value.replace(/\D/g, '').length >= 7) return '[redacted phone]'
  return value
}

export async function listActivity(input: {
  workspaceId: string
  environment: 'live' | 'test'
  from?: string
  to?: string
  connection?: string
  status?: string
  service?: string
  query?: string
  page?: number
  pageSize?: number
  journeyId?: string
}) {
  const admin = createAdminClient()
  const page = Math.max(1, input.page ?? 1)
  const pageSize = Math.min(50, Math.max(1, input.pageSize ?? 20))
  if (input.environment === 'test') {
    let query = admin.from('ai_test_journeys').select('*', { count: 'exact' }).eq('workspace_id', input.workspaceId).order('created_at', { ascending: false })
    if (input.from) query = query.gte('created_at', input.from)
    if (input.to) query = query.lt('created_at', input.to)
    if (input.connection) query = query.eq('connection', input.connection)
    if (input.status) query = query.eq('outcome', input.status)
    if (input.service) query = query.eq('service_name', input.service)
    if (input.journeyId) query = query.eq('id', input.journeyId)
    const { data, count, error } = await query.range((page - 1) * pageSize, page * pageSize - 1)
    if (error) throw new DaymarkError('validation_error', 'Could not load test runs.')
    const rows = (data ?? []).filter(item => {
      if (!input.query) return true
      return `${item.service_name} ${item.customer_name ?? ''} ${item.outcome}`.toLowerCase().includes(input.query.toLowerCase())
    })
    return {
      total: count ?? rows.length,
      page,
      page_size: pageSize,
      rows: rows.map(item => ({
        id: item.id,
        created_at: item.created_at,
        connection: item.connection === 'webmcp' ? 'Website AI booking' : 'External AI assistants',
        service: item.service_name,
        outcome: item.outcome,
        customer: item.customer_name ? 'Adult customer' : null,
        booking_id: null as string | null,
        date: item.local_date,
        time: item.local_time,
      })),
    }
  }

  let query = admin.from('agent_runs').select('*', { count: 'exact' }).eq('workspace_id', input.workspaceId).eq('environment', 'live').eq('probe', false).order('started_at', { ascending: false })
  if (input.from) query = query.gte('started_at', input.from)
  if (input.to) query = query.lt('started_at', input.to)
  if (input.connection === 'webmcp') query = query.eq('transport', 'webmcp')
  if (input.connection === 'remote_mcp') query = query.in('transport', ['mcp', 'remote_mcp'])
  if (input.status) query = query.eq('outcome', input.status)
  if (input.journeyId) query = query.eq('id', input.journeyId)
  const { data, count, error } = await query.range((page - 1) * pageSize, page * pageSize - 1)
  if (error) throw new DaymarkError('validation_error', 'Could not load live requests.')
  const serviceIds = [...new Set((data ?? []).map(item => item.service_id).filter(Boolean))] as string[]
  const bookingIds = [...new Set((data ?? []).map(item => item.booking_id).filter(Boolean))] as string[]
  const [{ data: services }, { data: bookings }] = await Promise.all([
    serviceIds.length ? admin.from('services').select('id, name').in('id', serviceIds) : Promise.resolve({ data: [] as Array<{ id: string; name: string }> }),
    bookingIds.length ? admin.from('bookings').select('id, public_reference, service_name, contact_name, local_date, local_time, status').in('id', bookingIds) : Promise.resolve({ data: [] as Array<{ id: string; public_reference: string; service_name: string; contact_name: string; local_date: string; local_time: string; status: string }> }),
  ])
  const serviceName = new Map((services ?? []).map(item => [item.id, item.name]))
  const bookingById = new Map((bookings ?? []).map(item => [item.id, item]))
  const rows = (data ?? []).map(item => {
    const booking = item.booking_id ? bookingById.get(item.booking_id) : null
    return {
      id: item.id,
      created_at: item.started_at,
      connection: item.transport === 'webmcp' ? 'Website AI booking' : 'External AI assistants',
      service: booking?.service_name ?? (item.service_id ? serviceName.get(item.service_id) ?? '—' : '—'),
      outcome: item.outcome ?? 'started',
      customer: item.booking_id ? 'Adult customer' : null,
      booking_id: item.booking_id,
      booking_reference: booking?.public_reference ?? null,
      date: booking?.local_date ?? null,
      time: booking ? String(booking.local_time).slice(0, 5) : null,
      client: item.client_evidence === 'verified' ? item.client_id : null,
    }
  }).filter(item => {
    if (input.service && item.service !== input.service) return false
    if (!input.query) return true
    return `${item.service} ${item.customer ?? ''} ${item.outcome} ${item.booking_reference ?? ''}`.toLowerCase().includes(input.query.toLowerCase())
  })
  return { total: count ?? rows.length, page, page_size: pageSize, rows }
}

export async function loadTimeline(workspaceId: string, environment: 'live' | 'test', id: string) {
  const admin = createAdminClient()
  if (environment === 'test') {
    const { data: journey } = await admin.from('ai_test_journeys').select('*').eq('workspace_id', workspaceId).eq('id', id).maybeSingle()
    if (!journey) throw new DaymarkError('not_found', 'This test run was not found.')
    const { data: events } = await admin.from('ai_test_events').select('*').eq('journey_id', id).order('created_at')
    return {
      journey: {
        id: journey.id,
        outcome: journey.outcome,
        service: journey.service_name,
        customer: journey.customer_name ? 'Adult customer' : null,
        calendar_result: journey.calendar_result,
        crm_result: journey.crm_result,
      },
      events: (events ?? []).map(event => ({ at: event.created_at, kind: event.kind, detail: event.detail, outcome: event.outcome })),
    }
  }
  const { data: run } = await admin.from('agent_runs').select('*').eq('workspace_id', workspaceId).eq('id', id).eq('environment', 'live').maybeSingle()
  if (!run) throw new DaymarkError('not_found', 'This request was not found.')
  const [{ data: calls }, { data: booking }, { data: intent }] = await Promise.all([
    admin.from('agent_calls').select('*').eq('run_id', run.id).order('started_at'),
    run.booking_id ? admin.from('bookings').select('id, public_reference, status, calendar_state, crm_state, contact_name, local_date, local_time, timezone').eq('id', run.booking_id).maybeSingle() : Promise.resolve({ data: null }),
    run.intent_id ? admin.from('booking_intents').select('id, status, local_date, local_time, timezone').eq('id', run.intent_id).maybeSingle() : Promise.resolve({ data: null }),
  ])
  const events = [
    ...(calls ?? []).map(call => ({ at: call.started_at, kind: call.tool, detail: `${call.tool} · ${call.outcome}`, outcome: call.outcome })),
    intent ? { at: run.last_seen_at, kind: 'approval', detail: `Review ${intent.status} for ${intent.local_date} ${String(intent.local_time).slice(0, 5)} ${intent.timezone}`, outcome: intent.status } : null,
    booking ? { at: run.last_seen_at, kind: 'booking', detail: `Booking ${booking.public_reference} · ${booking.status}`, outcome: booking.status } : null,
    booking ? { at: run.last_seen_at, kind: 'calendar', detail: `Calendar ${booking.calendar_state}`, outcome: booking.calendar_state } : null,
    booking ? { at: run.last_seen_at, kind: 'crm', detail: `CRM ${booking.crm_state}`, outcome: booking.crm_state } : null,
  ].filter(Boolean)
  return {
    journey: {
      id: run.id,
      outcome: run.outcome,
      customer: booking ? 'Adult customer' : null,
      booking_reference: booking?.public_reference ?? null,
      email: redact(null),
    },
    events,
  }
}
