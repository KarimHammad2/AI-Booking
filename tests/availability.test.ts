import { describe, expect, it } from 'vitest'
import { getAvailableTimes } from '../lib/availability'
import { createWillowWorkspace } from '../lib/daymark-seed'

describe('Willow Nursery fixture', () => {
  const workspace = createWillowWorkspace()
  const tour = workspace.services[0]

  it('blocks lunch and the closed training day', () => {
    const times = getAvailableTimes({ date: '2027-01-19', service: tour, settings: workspace.availability, bookings: workspace.bookings })
    expect(times).not.toContain('12:00')
    expect(getAvailableTimes({ date: '2027-01-28', service: tour, settings: workspace.availability, bookings: workspace.bookings })).toEqual([])
  })

  it('keeps morning-only hours on 29 January', () => {
    const times = getAvailableTimes({ date: '2027-01-29', service: tour, settings: workspace.availability, bookings: workspace.bookings })
    expect(times.every(time => time < '12:00')).toBe(true)
  })
})
