import { createClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'

const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL
const secret = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY
const origin = process.env.NEXT_PUBLIC_APP_ORIGIN ?? 'http://localhost:3000'

const enabled = Boolean(url && secret)

describe.skipIf(!enabled)('local booking engine', () => {
  it('creates a workspace, books a guest slot once, and rejects a concurrent overlap', async () => {
    const admin = createClient(url!, secret!, { auth: { persistSession: false, autoRefreshToken: false } })
    const email = `owner-${Date.now()}@example.com`
    const { data: created, error: userError } = await admin.auth.admin.createUser({ email, password: 'twelvechars!!', email_confirm: true })
    expect(userError).toBeNull()
    const userId = created.user!.id
    const slug = `test-studio-${Date.now()}`
    const { data: workspaceId, error: workspaceError } = await admin.rpc('daymark_create_workspace', {
      p_user_id: userId,
      p_name: 'Test Studio',
      p_location: 'Leeds',
      p_slug: slug,
      p_service_name: 'Consultation',
      p_duration: 30,
      p_meeting_type: 'In person',
      p_days_open: [true, true, true, true, true, true, true],
      p_opening: '09:00',
      p_closing: '17:00',
    })
    expect(workspaceError).toBeNull()
    expect(workspaceId).toBeTruthy()

    const servicesResponse = await fetch(`${origin}/api/v1/businesses/${slug}/services`)
    expect(servicesResponse.ok).toBe(true)
    const services = await servicesResponse.json() as { services: Array<{ id: string }> }
    const serviceId = services.services[0].id
    const from = new Date()
    from.setDate(from.getDate() + 2)
    const date = from.toISOString().slice(0, 10)
    const availabilityResponse = await fetch(`${origin}/api/v1/businesses/${slug}/availability?service_id=${serviceId}&from=${date}&to=${date}`)
    const availability = await availabilityResponse.json() as { slots: Array<{ start: string; local_time: string }> }
    expect(availability.slots.length).toBeGreaterThan(0)
    const slot = availability.slots[0]

    const sessionResponse = await fetch(`${origin}/api/v1/businesses/${slug}/widget-session`, { method: 'POST' })
    const session = await sessionResponse.json() as { session_token: string }
    const prepares = await Promise.all(Array.from({ length: 20 }, async (_, index) => {
      const response = await fetch(`${origin}/api/v1/businesses/${slug}/booking-intents`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-daymark-transport': 'widget', 'x-daymark-widget-session': session.session_token },
        body: JSON.stringify({ service_id: serviceId, start: slot.start, name: `Guest ${index}`, email: `guest${index}-${Date.now()}@example.com`, session_id: `s-${index}` }),
      })
      return response.json() as Promise<{ intent_id: string; approval_token: string }>
    }))

    const confirms = await Promise.all(prepares.map(async (prepared, index) => {
      const response = await fetch(`${origin}/api/v1/businesses/${slug}/booking-intents/${prepared.intent_id}/confirm`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'idempotency-key': `k-${index}-${Date.now()}`, 'x-daymark-transport': 'widget', 'x-daymark-widget-session': session.session_token },
        body: JSON.stringify({ approval_token: prepared.approval_token }),
      })
      return { ok: response.ok, status: response.status, body: await response.json() }
    }))

    const winners = confirms.filter(item => item.ok)
    expect(winners).toHaveLength(1)
    const { data: bookings } = await admin.from('bookings').select('id, status').eq('workspace_id', workspaceId).eq('status', 'confirmed')
    expect(bookings).toHaveLength(1)
    const { data: leads } = await admin.from('leads').select('id').eq('workspace_id', workspaceId)
    expect((leads ?? []).length).toBeGreaterThan(0)
  }, 60_000)

  it('keeps public availability open when calendar conflicts are on but Google is not connected', async () => {
    const admin = createClient(url!, secret!, { auth: { persistSession: false, autoRefreshToken: false } })
    const email = `conflict-${Date.now()}@example.com`
    const { data: created, error: userError } = await admin.auth.admin.createUser({ email, password: 'twelvechars!!', email_confirm: true })
    expect(userError).toBeNull()
    const slug = `conflict-studio-${Date.now()}`
    const { data: workspaceId, error: workspaceError } = await admin.rpc('daymark_create_workspace', {
      p_user_id: created.user!.id,
      p_name: 'Conflict Studio',
      p_location: 'Leeds',
      p_slug: slug,
      p_service_name: 'Consultation',
      p_duration: 30,
      p_meeting_type: 'In person',
      p_days_open: [true, true, true, true, true, true, true],
      p_opening: '09:00',
      p_closing: '17:00',
    })
    expect(workspaceError).toBeNull()
    const { error: settingsError } = await admin.from('schedule_settings').update({ avoid_calendar_conflicts: true }).eq('workspace_id', workspaceId)
    expect(settingsError).toBeNull()
    const servicesResponse = await fetch(`${origin}/api/v1/businesses/${slug}/services`)
    expect(servicesResponse.ok).toBe(true)
    const services = await servicesResponse.json() as { services: Array<{ id: string }> }
    const from = new Date()
    from.setDate(from.getDate() + 2)
    const date = from.toISOString().slice(0, 10)
    const availabilityResponse = await fetch(`${origin}/api/v1/businesses/${slug}/availability?service_id=${services.services[0].id}&from=${date}&to=${date}`)
    expect(availabilityResponse.status).toBe(200)
    const availability = await availabilityResponse.json() as { slots: Array<{ start: string }> }
    expect(availability.slots.length).toBeGreaterThan(0)
  })
})
