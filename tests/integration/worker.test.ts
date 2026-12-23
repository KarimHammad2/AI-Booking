import { createClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'

const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL
const secret = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY
const origin = process.env.NEXT_PUBLIC_APP_ORIGIN ?? 'http://localhost:3000'
const workerSecret = process.env.DAYMARK_WORKER_SECRET
const enabled = Boolean(url && secret && workerSecret)

describe.skipIf(!enabled)('worker and provider gaps', () => {
  it('rejects an unauthenticated worker call and completes unconnected jobs without duplicating the booking', async () => {
    const denied = await fetch(`${origin}/api/internal/worker`, { method: 'POST' })
    expect(denied.status).toBe(401)

    const admin = createClient(url!, secret!, { auth: { persistSession: false, autoRefreshToken: false } })
    const { data: created } = await admin.auth.admin.createUser({ email: `worker-${Date.now()}@example.com`, password: 'twelvechars!!', email_confirm: true })
    const slug = `worker-studio-${Date.now()}`
    const { data: workspaceId } = await admin.rpc('daymark_create_workspace', {
      p_user_id: created.user!.id, p_name: 'Worker Studio', p_location: 'York', p_slug: slug, p_service_name: 'Visit', p_duration: 30, p_meeting_type: 'In person', p_days_open: [true, true, true, true, true, true, true], p_opening: '09:00', p_closing: '17:00',
    })
    const services = await fetch(`${origin}/api/v1/businesses/${slug}/services`, { headers: { 'x-daymark-transport': 'widget' } }).then(response => response.json()) as { services: Array<{ id: string }> }
    const from = new Date()
    from.setDate(from.getDate() + 5)
    const date = from.toISOString().slice(0, 10)
    const availability = await fetch(`${origin}/api/v1/businesses/${slug}/availability?service_id=${services.services[0].id}&from=${date}&to=${date}`).then(response => response.json()) as { slots: Array<{ start: string }> }
    const session = await fetch(`${origin}/api/v1/businesses/${slug}/widget-session`, { method: 'POST' }).then(response => response.json()) as { session_token: string }
    const prepared = await fetch(`${origin}/api/v1/businesses/${slug}/booking-intents`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-daymark-transport': 'widget', 'x-daymark-widget-session': session.session_token },
      body: JSON.stringify({ service_id: services.services[0].id, start: availability.slots[0].start, name: 'Worker Guest', email: `worker-guest-${Date.now()}@example.com`, session_id: 'worker' }),
    }).then(response => response.json()) as { intent_id: string; approval_token: string }
    const confirmed = await fetch(`${origin}/api/v1/businesses/${slug}/booking-intents/${prepared.intent_id}/confirm`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'idempotency-key': `worker-${Date.now()}`, 'x-daymark-transport': 'widget', 'x-daymark-widget-session': session.session_token },
      body: JSON.stringify({ approval_token: prepared.approval_token }),
    })
    expect(confirmed.ok).toBe(true)

    const ran = await fetch(`${origin}/api/internal/worker`, { method: 'POST', headers: { authorization: `Bearer ${workerSecret}` } })
    expect(ran.ok).toBe(true)
    const again = await fetch(`${origin}/api/internal/worker`, { method: 'POST', headers: { authorization: `Bearer ${workerSecret}` } })
    expect(again.ok).toBe(true)
    const { data: bookings } = await admin.from('bookings').select('id, status, calendar_state, crm_state').eq('workspace_id', workspaceId)
    expect(bookings).toHaveLength(1)
    expect(bookings?.[0]?.status).toBe('confirmed')
  }, 60_000)
})
