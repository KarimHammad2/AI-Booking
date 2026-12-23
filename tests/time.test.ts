import { describe, expect, it } from 'vitest'
import { addDays, formatInZone, weekdayInZone, zonedLocalToUtc } from '../lib/server/time'

describe('timezone conversion', () => {
  it('converts a London winter morning to UTC', () => {
    const instant = zonedLocalToUtc('2027-01-19', '09:00', 'Europe/London')
    expect(instant?.toISOString()).toBe('2027-01-19T09:00:00.000Z')
  })

  it('rejects the missing spring-forward hour', () => {
    expect(zonedLocalToUtc('2026-03-29', '01:30', 'Europe/London')).toBeNull()
  })

  it('keeps weekday numbering Monday-first', () => {
    expect(weekdayInZone('2027-01-19', 'Europe/London')).toBe(1)
    expect(addDays('2027-01-19', 1)).toBe('2027-01-20')
    expect(formatInZone(new Date('2027-01-19T09:00:00Z'), 'Europe/London').time).toBe('09:00')
  })

  it('keeps the repeated fall-back hour in London', () => {
    const first = zonedLocalToUtc('2026-10-25', '01:30', 'Europe/London')
    expect(first).not.toBeNull()
    expect(formatInZone(first!, 'Europe/London').time).toBe('01:30')
  })

  it('converts a second timezone independently of London', () => {
    const instant = zonedLocalToUtc('2027-01-19', '09:00', 'America/New_York')
    expect(instant?.toISOString()).toBe('2027-01-19T14:00:00.000Z')
  })
})

