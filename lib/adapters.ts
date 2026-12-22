import type { Booking, Lead } from '@/lib/daymark-types'

export type AdapterResult = { ok: boolean; message: string }

function wait(ms = 280) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

export const calendarAdapter = {
  async createEvent(booking: Booking): Promise<AdapterResult> {
    await wait()
    return { ok: true, message: `Google Calendar event created for ${booking.name}` }
  },
  async updateEvent(booking: Booking): Promise<AdapterResult> {
    await wait()
    return { ok: true, message: `Google Calendar event updated for ${booking.name}` }
  },
  async cancelEvent(booking: Booking): Promise<AdapterResult> {
    await wait()
    return { ok: true, message: `Google Calendar event removed for ${booking.name}` }
  },
  async testConnection(): Promise<AdapterResult> {
    await wait()
    return { ok: true, message: 'Google Calendar demo connection is healthy' }
  },
}

export const crmAdapter = {
  async syncLead(lead: Lead, fail = false): Promise<AdapterResult> {
    await wait()
    if (fail) return { ok: false, message: 'GoHighLevel contact update failed' }
    return { ok: true, message: `GoHighLevel contact synced for ${lead.name}` }
  },
  async syncBooking(booking: Booking, fail = false): Promise<AdapterResult> {
    await wait()
    if (fail) return { ok: false, message: 'GoHighLevel appointment sync failed' }
    return { ok: true, message: `GoHighLevel appointment synced for ${booking.name}` }
  },
  async testConnection(): Promise<AdapterResult> {
    await wait()
    return { ok: true, message: 'GoHighLevel demo connection is healthy' }
  },
}

export const restAdapter = {
  async listServices() {
    await wait(120)
    return { ok: true, message: 'Demo REST services listed' }
  },
}
