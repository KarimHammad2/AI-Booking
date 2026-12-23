import { createAdminClient } from '@/lib/supabase/admin'
import { DaymarkError } from '@/lib/server/errors'
import { addDays, formatInZone, fromMinutes, nowUtc, toMinutes, weekdayInZone, zonedLocalToUtc } from '@/lib/server/time'
import { getGoogleBusy } from '@/lib/server/google'
import { assertAiChannel, assertAiService, serviceAllowedForAi, aiChannelFromTransport } from '@/lib/server/ai-channels'

export type Channel = 'website' | 'ai' | 'staff' | 'unknown'

type Interval = { start: number; end: number }

export async function loadSchedule(workspaceId: string) {
  const admin = createAdminClient()
  const [{ data: workspace }, { data: settings }, { data: hours }, { data: breaks }, { data: overrides }, { data: blocks }, { data: bookings }, { data: resource }] = await Promise.all([
    admin.from('workspaces').select('*').eq('id', workspaceId).single(),
    admin.from('schedule_settings').select('*').eq('workspace_id', workspaceId).single(),
    admin.from('weekly_hours').select('*').eq('workspace_id', workspaceId),
    admin.from('weekly_breaks').select('*').eq('workspace_id', workspaceId),
    admin.from('date_overrides').select('*').eq('workspace_id', workspaceId),
    admin.from('time_blocks').select('*').eq('workspace_id', workspaceId),
    admin.from('bookings').select('id, resource_id, starts_at, ends_at, status').eq('workspace_id', workspaceId).in('status', ['confirmed', 'pending_calendar', 'processing']),
    admin.from('resources').select('*').eq('workspace_id', workspaceId).eq('is_default', true).single(),
  ])
  if (!workspace || !settings || !resource) throw new DaymarkError('not_found', 'This business is not available.')
  return { workspace, settings, hours: hours ?? [], breaks: breaks ?? [], overrides: overrides ?? [], blocks: blocks ?? [], bookings: bookings ?? [], resource }
}

function dayIntervals(date: string, schedule: Awaited<ReturnType<typeof loadSchedule>>): Interval[] {
  const override = schedule.overrides.find(item => item.on_date === date)
  if (override?.kind === 'closed') return []
  if (override && override.start_local && override.end_local) {
    return [{ start: toMinutes(override.start_local.slice(0, 5)), end: toMinutes(override.end_local.slice(0, 5)) }]
  }
  const weekday = weekdayInZone(date, schedule.workspace.timezone)
  return schedule.hours
    .filter(item => item.weekday === weekday)
    .map(item => ({ start: toMinutes(item.start_local.slice(0, 5)), end: toMinutes(item.end_local.slice(0, 5)) }))
}

function breaksFor(date: string, schedule: Awaited<ReturnType<typeof loadSchedule>>): Interval[] {
  const weekday = weekdayInZone(date, schedule.workspace.timezone)
  return schedule.breaks
    .filter(item => item.weekday === null || item.weekday === weekday)
    .map(item => ({ start: toMinutes(item.start_local.slice(0, 5)), end: toMinutes(item.end_local.slice(0, 5)) }))
}

export async function getAvailability(input: {
  workspaceId: string
  serviceId: string
  from: string
  to: string
  channel: Channel
  ignoreBookingId?: string
  transport?: string
}) {
  const admin = createAdminClient()
  const schedule = await loadSchedule(input.workspaceId)
  const { data: service } = await admin.from('services').select('*').eq('id', input.serviceId).eq('workspace_id', input.workspaceId).maybeSingle()
  if (!service || !service.active || service.archived_at) throw new DaymarkError('not_found', 'That service is not available.')
  if (input.channel === 'website' && !service.channel_website) throw new DaymarkError('channel_disabled', 'This service cannot be booked on the website.')
  if (input.channel === 'ai' || input.channel === 'unknown') {
    await assertAiChannel(input.workspaceId, input.transport, input.channel)
    if (!serviceAllowedForAi(service, aiChannelFromTransport(input.transport))) throw new DaymarkError('channel_disabled', 'This service cannot be booked by an AI agent.')
  }
  if (input.channel === 'staff' && !service.channel_staff) throw new DaymarkError('channel_disabled', 'This service cannot be booked by staff.')
  if (input.channel === 'unknown' && !service.channel_ai && !service.channel_website) throw new DaymarkError('channel_disabled', 'This service cannot be booked through this channel.')

  const zone = schedule.workspace.timezone
  const today = formatInZone(nowUtc(), zone).date
  const horizonEnd = addDays(today, schedule.settings.horizon_days)
  const from = input.from < today ? today : input.from
  const to = input.to > horizonEnd ? horizonEnd : input.to
  if (from > to) return { timezone: zone, revision: schedule.settings.revision, slots: [] as Array<{ start: string; end: string; local_date: string; local_time: string }> }

  let googleBusy: Array<{ start: Date; end: Date }> = []
  if (schedule.settings.avoid_calendar_conflicts) {
    const busy = await getGoogleBusy(input.workspaceId, zonedLocalToUtc(from, '00:00', zone)!, zonedLocalToUtc(addDays(to, 1), '00:00', zone)!)
    if (busy.status === 'unknown') throw new DaymarkError('calendar_unknown', 'Google Calendar availability could not be checked. Reconnect or retry.')
    if (busy.status === 'ok') googleBusy = busy.intervals
  }

  const slots: Array<{ start: string; end: string; local_date: string; local_time: string }> = []
  for (let date = from; date <= to; date = addDays(date, 1)) {
    const windows = dayIntervals(date, schedule)
    const pauses = breaksFor(date, schedule)
    for (const window of windows) {
      for (let start = window.start; start + service.duration_minutes <= window.end; start += schedule.settings.slot_step_minutes) {
        const end = start + service.duration_minutes
        if (pauses.some(pause => start < pause.end && end > pause.start)) continue
        const startUtc = zonedLocalToUtc(date, fromMinutes(start), zone)
        const endUtc = zonedLocalToUtc(date, fromMinutes(end), zone)
        if (!startUtc || !endUtc) continue
        const noticeAt = new Date(nowUtc().getTime() + schedule.settings.notice_minutes * 60000)
        if (startUtc < noticeAt) continue
        const bufferMs = schedule.settings.buffer_minutes * 60000
        const busyStart = startUtc.getTime()
        const busyEnd = endUtc.getTime() + bufferMs
        const bookingConflict = schedule.bookings.some(booking => {
          if (booking.id === input.ignoreBookingId || booking.resource_id !== service.resource_id) return false
          const otherStart = new Date(booking.starts_at).getTime()
          const otherEnd = new Date(booking.ends_at).getTime() + bufferMs
          return busyStart < otherEnd && busyEnd > otherStart
        })
        const blockConflict = schedule.blocks.some(block => {
          if (block.resource_id !== service.resource_id) return false
          return busyStart < new Date(block.ends_at).getTime() && busyEnd > new Date(block.starts_at).getTime()
        })
        const googleConflict = googleBusy.some(block => busyStart < block.end.getTime() && busyEnd > block.start.getTime())
        if (!bookingConflict && !blockConflict && !googleConflict) {
          slots.push({
            start: startUtc.toISOString(),
            end: endUtc.toISOString(),
            local_date: date,
            local_time: fromMinutes(start),
          })
        }
      }
    }
  }
  return { timezone: zone, revision: schedule.settings.revision, slots, service }
}

export async function assertSlotOpen(input: {
  workspaceId: string
  serviceId: string
  startsAt: string
  channel: Channel
  ignoreBookingId?: string
  transport?: string
}) {
  if (input.channel === 'ai' || input.channel === 'unknown') {
    await assertAiService(input.workspaceId, input.serviceId, input.transport, input.channel)
  }
  const start = new Date(input.startsAt)
  const schedule = await loadSchedule(input.workspaceId)
  const local = formatInZone(start, schedule.workspace.timezone)
  const availability = await getAvailability({
    workspaceId: input.workspaceId,
    serviceId: input.serviceId,
    from: local.date,
    to: local.date,
    channel: input.channel,
    ignoreBookingId: input.ignoreBookingId,
    transport: input.transport,
  })
  const match = availability.slots.find(slot => slot.start === start.toISOString() || new Date(slot.start).getTime() === start.getTime())
  if (!match) throw new DaymarkError('slot_unavailable', 'That time is no longer available.', { alternatives: availability.slots.slice(0, 8) })
  return { ...match, timezone: availability.timezone, revision: availability.revision, service: availability.service! }
}
