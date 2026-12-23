import { describe, expect, it } from 'vitest'
import { getAvailableTimes, slotIsAvailable } from '../lib/availability'
import { createWillowWorkspace } from '../lib/daymark-seed'

describe('Willow Nursery fixture', () => {
  const workspace = createWillowWorkspace()
  const tour = workspace.services.find(item => item.name === 'Nursery tour')
  const call = workspace.services.find(item => item.name === 'Parent call')
  const visit = workspace.services.find(item => item.name === 'Settling-in visit')

  it('keeps 60 leads, 42 converted leads and the 29/13 channel split', () => {
    expect(workspace.leads).toHaveLength(60)
    const converted = workspace.leads.filter(lead => workspace.bookings.some(booking => booking.email.toLowerCase() === lead.email.toLowerCase() && booking.status === 'Confirmed'))
    expect(converted).toHaveLength(42)
    expect(Math.round((converted.length / workspace.leads.length) * 100)).toBe(70)
    expect(workspace.bookings.filter(booking => booking.status === 'Confirmed' && booking.source === 'Website')).toHaveLength(29)
    expect(workspace.bookings.filter(booking => booking.status === 'Confirmed' && booking.source === 'AI agent')).toHaveLength(13)
  })

  it('offers Charlotte Bell 09:30 on 21 January and blocks the staff meeting start', () => {
    const times = getAvailableTimes({ date: '2027-01-21', service: tour, settings: workspace.availability, bookings: workspace.bookings })
    expect(times).not.toContain('09:00')
    expect(slotIsAvailable({ date: '2027-01-21', service: tour, settings: workspace.availability, bookings: workspace.bookings, time: '09:30' })).toBe(true)
  })

  it('offers Alex Morgan 10:30 on 22 January for a nursery tour', () => {
    expect(slotIsAvailable({ date: '2027-01-22', service: tour, settings: workspace.availability, bookings: workspace.bookings, time: '10:30' })).toBe(true)
    expect(call?.duration).toBe(15)
    expect(visit?.duration).toBe(45)
  })
})
