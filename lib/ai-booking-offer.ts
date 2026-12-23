export type OfferSlot = {
  start: string
  end?: string
  local_date: string
  local_time: string
}

export type Period = 'morning' | 'afternoon' | 'day'

export function isMorning(time: string) {
  return time < '12:00'
}

export function filterPeriod(slots: OfferSlot[], period: Period) {
  if (period === 'morning') return slots.filter(slot => isMorning(slot.local_time))
  if (period === 'afternoon') return slots.filter(slot => !isMorning(slot.local_time))
  return slots
}

export function futureSlots(slots: OfferSlot[], nowIso: string) {
  const now = new Date(nowIso).getTime()
  return slots.filter(slot => new Date(slot.start).getTime() > now)
}

export function offerTimes(input: {
  requestedDate: string
  period: Period
  daySlots: OfferSlot[]
  laterSlots: OfferSlot[]
  nowIso: string
}) {
  const day = futureSlots(input.daySlots.filter(slot => slot.local_date === input.requestedDate), input.nowIso)
  const preferred = filterPeriod(day, input.period)
  if (preferred.length) {
    return {
      kind: 'available' as const,
      slots: preferred,
      dayFull: false,
      periodFull: false,
      alternatives: [] as OfferSlot[],
    }
  }
  if (day.length && input.period !== 'day') {
    return {
      kind: 'period_full' as const,
      slots: day,
      dayFull: false,
      periodFull: true,
      alternatives: day,
    }
  }
  const later = futureSlots(input.laterSlots.filter(slot => slot.local_date !== input.requestedDate), input.nowIso)
  const laterPreferred = input.period === 'day' ? later : filterPeriod(later, input.period)
  const alternatives = (laterPreferred.length ? laterPreferred : later).slice(0, 6)
  if (alternatives.length) {
    return {
      kind: 'alternatives' as const,
      slots: [] as OfferSlot[],
      dayFull: true,
      periodFull: true,
      alternatives,
    }
  }
  return {
    kind: 'none' as const,
    slots: [] as OfferSlot[],
    dayFull: day.length === 0,
    periodFull: true,
    alternatives: [] as OfferSlot[],
  }
}

export function nextWeekday(fromDate: string, weekday: number) {
  const date = new Date(`${fromDate}T12:00:00Z`)
  const current = date.getUTCDay()
  const delta = (weekday - current + 7) % 7 || 7
  date.setUTCDate(date.getUTCDate() + delta)
  return date.toISOString().slice(0, 10)
}
