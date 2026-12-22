import { DEMO_DATE, DEMO_TIME, type AvailabilitySettings, type Booking, type DaymarkService } from '@/lib/daymark-types'

export function toMinutes(value: string) {
  const [hour, minute] = value.split(':').map(Number)
  return hour * 60 + minute
}

export function fromMinutes(value: number) {
  return `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`
}

export function addMinutes(time: string, duration: number) {
  return fromMinutes(toMinutes(time) + duration)
}

export function weekdayIndex(date: string) {
  const value = new Date(`${date}T12:00:00Z`)
  return (value.getUTCDay() + 6) % 7
}

export function dayOffsetFromDemo(date: string) {
  const dateValue = new Date(`${date}T12:00:00Z`)
  const anchor = new Date(`${DEMO_DATE}T12:00:00Z`)
  return Math.round((dateValue.getTime() - anchor.getTime()) / 86400000)
}

export function overrideFor(settings: AvailabilitySettings, date: string) {
  return settings.dateOverrides.find(item => item.date === date)
}

export function isDateClosed(settings: AvailabilitySettings, date: string) {
  const override = overrideFor(settings, date)
  if (override?.kind === 'closed') return true
  return !settings.daysOpen[weekdayIndex(date)]
}

export function closingMinutes(settings: AvailabilitySettings, date: string) {
  const override = overrideFor(settings, date)
  if (override?.kind === 'morning') return toMinutes(override.end ?? '12:00')
  if (override?.kind === 'custom' && override.end) return toMinutes(override.end)
  return toMinutes(settings.closingTime)
}

export function openingMinutes(settings: AvailabilitySettings, date: string) {
  const override = overrideFor(settings, date)
  if (override?.kind === 'custom' && override.start) return toMinutes(override.start)
  if (override?.kind === 'morning' && override.start) return toMinutes(override.start)
  return toMinutes(settings.openingTime)
}

export function getAvailableTimes({
  date,
  service,
  settings,
  bookings,
  ignoreBookingId,
}: {
  date: string
  service: DaymarkService | undefined
  settings: AvailabilitySettings
  bookings: Booking[]
  ignoreBookingId?: string
}) {
  if (!service || !service.active) return []
  if (isDateClosed(settings, date)) return []
  const offset = dayOffsetFromDemo(date)
  if (offset < 0 || offset > settings.bookingWindowDays) return []

  const opening = openingMinutes(settings, date)
  const closing = closingMinutes(settings, date)
  const lunchStart = toMinutes(settings.lunchStart)
  const lunchEnd = toMinutes(settings.lunchEnd)
  const noticeThreshold = toMinutes(DEMO_TIME) + settings.minimumNoticeMinutes
  const result: string[] = []

  for (let start = opening; start + service.duration <= closing; start += 30) {
    const end = start + service.duration + settings.bufferMinutes
    if (offset * 1440 + start < noticeThreshold) continue
    if (settings.lunchEnabled && start < lunchEnd && start + service.duration > lunchStart) continue
    const conflicts = bookings.some(booking => {
      if (booking.status !== 'Confirmed' || booking.date !== date || booking.id === ignoreBookingId) return false
      const bookingStart = toMinutes(booking.time)
      const bookingEnd = bookingStart + booking.duration + settings.bufferMinutes
      return start < bookingEnd && end > bookingStart
    })
    const calendarConflict = settings.avoidCalendarConflicts && (settings.calendarBusy ?? []).some(block => {
      if (block.date !== date) return false
      return start < toMinutes(block.end) && end > toMinutes(block.start)
    })
    if (!conflicts && !calendarConflict) result.push(fromMinutes(start))
  }
  return result
}

export function slotIsAvailable(args: Parameters<typeof getAvailableTimes>[0] & { time: string }) {
  return getAvailableTimes(args).includes(args.time)
}

export function daySlots(settings: AvailabilitySettings, date: string, duration: number) {
  if (isDateClosed(settings, date)) return []
  const opening = openingMinutes(settings, date)
  const closing = closingMinutes(settings, date)
  const slots: string[] = []
  for (let start = opening; start + duration <= closing; start += 30) slots.push(fromMinutes(start))
  return slots
}
