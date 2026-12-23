import { describe, expect, it } from 'vitest'
import { futureSlots, offerTimes } from '@/lib/ai-booking-offer'

const now = '2026-12-23T08:00:00.000Z'

function slot(date: string, time: string) {
  return { start: `${date}T${time}:00.000Z`, local_date: date, local_time: time }
}

describe('AI booking offer rules', () => {
  it('offers afternoon times when a date-only request still has afternoon availability', () => {
    const result = offerTimes({
      requestedDate: '2026-12-24',
      period: 'day',
      daySlots: [slot('2026-12-24', '14:00'), slot('2026-12-24', '15:00')],
      laterSlots: [],
      nowIso: now,
    })
    expect(result.kind).toBe('available')
    expect(result.slots.map(item => item.local_time)).toEqual(['14:00', '15:00'])
  })

  it('does not claim the whole day is full when only the morning is full', () => {
    const result = offerTimes({
      requestedDate: '2026-12-24',
      period: 'morning',
      daySlots: [slot('2026-12-24', '14:30')],
      laterSlots: [],
      nowIso: now,
    })
    expect(result.kind).toBe('period_full')
    expect(result.dayFull).toBe(false)
    expect(result.slots.map(item => item.local_time)).toEqual(['14:30'])
  })

  it('offers later alternatives when the requested morning has no slots', () => {
    const result = offerTimes({
      requestedDate: '2026-12-23',
      period: 'morning',
      daySlots: [],
      laterSlots: [slot('2026-12-24', '09:30'), slot('2026-12-24', '10:30')],
      nowIso: now,
    })
    expect(result.kind).toBe('alternatives')
    expect(result.alternatives.map(item => item.local_time)).toEqual(['09:30', '10:30'])
  })

  it('never offers past slots', () => {
    const slots = futureSlots([
      { start: '2026-12-23T07:00:00.000Z', local_date: '2026-12-23', local_time: '07:00' },
      { start: '2026-12-23T10:00:00.000Z', local_date: '2026-12-23', local_time: '10:00' },
    ], now)
    expect(slots).toHaveLength(1)
    expect(slots[0].local_time).toBe('10:00')
  })
})
