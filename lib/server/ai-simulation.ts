import { createAdminClient } from '@/lib/supabase/admin'
import { DaymarkError } from '@/lib/server/errors'
import { addDays, formatInZone, nowUtc } from '@/lib/server/time'
import { getAvailability } from '@/lib/server/scheduling'
import { offerTimes, type Period } from '@/lib/ai-booking-offer'
import { loadAiSettings, serviceAllowedForAi, type AiChannel } from '@/lib/server/ai-channels'

export type SimulationScenario = 'normal' | 'full_day' | 'slot_taken' | 'provider_failure'

type Slot = { start: string; end: string; local_date: string; local_time: string }

function applyScenario(slots: Slot[], scenario: SimulationScenario, date: string, period: Period) {
  if (scenario === 'full_day') return slots.filter(slot => slot.local_date !== date)
  if (scenario === 'normal' && period === 'morning') return slots
  return slots
}

export async function nextTestDate(workspaceId: string, serviceId: string, transport: 'webmcp' | 'mcp' = 'webmcp') {
  const admin = createAdminClient()
  const { data: workspace } = await admin.from('workspaces').select('timezone').eq('id', workspaceId).single()
  const zone = workspace?.timezone ?? 'Europe/London'
  const today = formatInZone(nowUtc(), zone).date
  for (let offset = 1; offset <= 21; offset += 1) {
    const date = addDays(today, offset)
    const availability = await getAvailability({ workspaceId, serviceId, from: date, to: date, channel: 'ai', transport })
    if (availability.slots.length) return { date, timezone: zone, slots: availability.slots }
  }
  return { date: addDays(today, 1), timezone: zone, slots: [] as Slot[] }
}

export async function startSimulation(input: {
  workspaceId: string
  connection: AiChannel
  serviceId?: string
  scenario?: SimulationScenario
  date?: string
  period?: Period
}) {
  const admin = createAdminClient()
  const settings = await loadAiSettings(input.workspaceId)
  const { data: services } = await admin.from('services').select('*').eq('workspace_id', input.workspaceId).eq('active', true).is('archived_at', null)
  const allowed = (services ?? []).filter(service => serviceAllowedForAi(service, input.connection))
  const service = allowed.find(item => item.id === input.serviceId) ?? allowed[0]
  if (!service) throw new DaymarkError('channel_disabled', 'No active service is bookable through this connection.')
  const scenario = input.scenario ?? 'normal'
  const period = input.period ?? 'morning'
  const next = await nextTestDate(input.workspaceId, service.id, input.connection === 'remote_mcp' ? 'mcp' : 'webmcp')
  const date = input.date ?? next.date
  const { data: journey, error } = await admin.from('ai_test_journeys').insert({
    workspace_id: input.workspaceId,
    connection: input.connection,
    service_id: service.id,
    service_name: service.name,
    scenario,
    requested_date: date,
    requested_period: period,
    timezone: next.timezone,
    outcome: 'started',
  }).select('*').single()
  if (error || !journey) throw new DaymarkError('validation_error', 'Could not start this test run.')
  await addEvent(input.workspaceId, journey.id, 'service_found', `${service.name} · ${service.duration_minutes} minutes`)
  const availability = await checkSimulationAvailability({
    workspaceId: input.workspaceId,
    journeyId: journey.id,
    date,
    period,
  })
  return { journey, service: { id: service.id, name: service.name, duration_minutes: service.duration_minutes, location: service.location }, enquiry_enabled: settings.enquiry_enabled, ...availability }
}

export async function checkSimulationAvailability(input: {
  workspaceId: string
  journeyId: string
  date: string
  period: Period
}) {
  const admin = createAdminClient()
  const { data: journey } = await admin.from('ai_test_journeys').select('*').eq('id', input.journeyId).eq('workspace_id', input.workspaceId).maybeSingle()
  if (!journey || !journey.service_id) throw new DaymarkError('not_found', 'This test run was not found.')
  try {
    const horizon = addDays(input.date, 14)
    const availability = await getAvailability({
      workspaceId: input.workspaceId,
      serviceId: journey.service_id,
      from: input.date,
      to: horizon,
      channel: 'ai',
      transport: journey.connection === 'webmcp' ? 'webmcp' : 'mcp',
    })
    const scenarioSlots = applyScenario(availability.slots, journey.scenario as SimulationScenario, input.date, input.period)
    const offer = offerTimes({
      requestedDate: input.date,
      period: input.period,
      daySlots: scenarioSlots.filter(slot => slot.local_date === input.date),
      laterSlots: scenarioSlots,
      nowIso: nowUtc().toISOString(),
    })
    await admin.from('ai_test_journeys').update({ requested_date: input.date, requested_period: input.period, outcome: offer.kind }).eq('id', journey.id)
    await addEvent(input.workspaceId, journey.id, 'availability_checked', `${offer.kind} · ${offer.slots.length || offer.alternatives.length} times`)
    return {
      timezone: availability.timezone,
      duration_minutes: availability.service?.duration_minutes ?? 30,
      date: input.date,
      period: input.period,
      offer,
    }
  } catch (error) {
    await admin.from('ai_test_journeys').update({ outcome: 'availability_failed' }).eq('id', journey.id)
    await addEvent(input.workspaceId, journey.id, 'availability_failed', error instanceof Error ? error.message : 'Availability could not be checked', 'failed')
    throw error
  }
}

export async function confirmSimulation(input: {
  workspaceId: string
  journeyId: string
  start: string
  name: string
  email: string
  phone?: string
}) {
  const admin = createAdminClient()
  const { data: journey } = await admin.from('ai_test_journeys').select('*').eq('id', input.journeyId).eq('workspace_id', input.workspaceId).maybeSingle()
  if (!journey || !journey.service_id) throw new DaymarkError('not_found', 'This test run was not found.')
  if (!input.name.trim() || !input.email.trim()) throw new DaymarkError('validation_error', 'Enter the adult customer’s name and email.')
  const local = input.start
  const availability = await getAvailability({
    workspaceId: input.workspaceId,
    serviceId: journey.service_id,
    from: journey.requested_date ?? formatInZone(nowUtc(), journey.timezone ?? 'Europe/London').date,
    to: addDays(journey.requested_date ?? formatInZone(nowUtc(), journey.timezone ?? 'Europe/London').date, 14),
    channel: 'ai',
    transport: journey.connection === 'webmcp' ? 'webmcp' : 'mcp',
  })
  const slot = availability.slots.find(item => item.start === local || item.local_time === local)
  if (!slot) throw new DaymarkError('slot_unavailable', 'That time is no longer available.', { alternatives: availability.slots.slice(0, 6) })
  if (journey.scenario === 'slot_taken') {
    await admin.from('ai_test_journeys').update({ outcome: 'slot_taken' }).eq('id', journey.id)
    await addEvent(input.workspaceId, journey.id, 'slot_taken', 'The selected time was taken during review', 'failed')
    throw new DaymarkError('slot_taken', 'That time was taken during review. Choose another time.', { alternatives: availability.slots.filter(item => item.start !== slot.start).slice(0, 6) })
  }
  const calendar = journey.scenario === 'provider_failure' ? 'failed' : 'simulated'
  const crm = journey.scenario === 'provider_failure' ? 'failed' : 'simulated'
  await admin.from('ai_test_journeys').update({
    outcome: 'confirmed',
    customer_name: input.name.trim(),
    local_date: slot.local_date,
    local_time: slot.local_time,
    timezone: availability.timezone,
    calendar_result: calendar,
    crm_result: crm,
  }).eq('id', journey.id)
  await addEvent(input.workspaceId, journey.id, 'details_collected', 'Adult contact details collected for this test')
  await addEvent(input.workspaceId, journey.id, 'approved', `Approved for ${slot.local_date} ${slot.local_time}`)
  await addEvent(input.workspaceId, journey.id, 'test_booking_confirmed', 'Test booking confirmed. No live booking was created.')
  await addEvent(input.workspaceId, journey.id, 'calendar', calendar === 'failed' ? 'Simulated calendar provider failed' : 'Simulated calendar result recorded', calendar === 'failed' ? 'failed' : 'ok')
  await addEvent(input.workspaceId, journey.id, 'crm', crm === 'failed' ? 'Simulated CRM provider failed' : 'Simulated CRM result recorded', crm === 'failed' ? 'failed' : 'ok')
  const { count: liveBookings } = await admin.from('bookings').select('id', { count: 'exact', head: true }).eq('workspace_id', input.workspaceId)
  const { count: liveLeads } = await admin.from('leads').select('id', { count: 'exact', head: true }).eq('workspace_id', input.workspaceId)
  return {
    journey_id: journey.id,
    status: 'confirmed',
    date: slot.local_date,
    time: slot.local_time,
    timezone: availability.timezone,
    calendar_result: calendar,
    crm_result: crm,
    live_bookings: liveBookings ?? 0,
    live_leads: liveLeads ?? 0,
  }
}

async function addEvent(workspaceId: string, journeyId: string, kind: string, detail: string, outcome?: string) {
  const admin = createAdminClient()
  await admin.from('ai_test_events').insert({ workspace_id: workspaceId, journey_id: journeyId, kind, detail, outcome: outcome ?? null })
}
