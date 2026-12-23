import { createClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'

const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL
const secret = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY
const origin = process.env.NEXT_PUBLIC_APP_ORIGIN ?? 'http://localhost:3000'
const enabled = Boolean(url && secret)

async function createBusiness() {
  const admin = createClient(url!, secret!, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data: created } = await admin.auth.admin.createUser({ email: `approval-${Date.now()}@example.com`, password: 'twelvechars!!', email_confirm: true })
  const slug = `approval-${Date.now()}`
  const { data: workspaceId } = await admin.rpc('daymark_create_workspace', {
    p_user_id: created.user!.id, p_name: 'Approval Studio', p_location: 'Leeds', p_slug: slug, p_service_name: 'Consultation', p_duration: 30,
    p_meeting_type: 'In person', p_days_open: [true, true, true, true, true, true, true], p_opening: '09:00', p_closing: '17:00',
  })
  return { admin, slug, workspaceId: workspaceId as string }
}

describe.skipIf(!enabled)('approval security', () => {
  it('does not give a widget header the approval token without a server session', async () => {
    const { slug } = await createBusiness()
    const services = await fetch(`${origin}/api/v1/businesses/${slug}/services`).then(response => response.json()) as { services: Array<{ id: string }> }
    const from = new Date()
    from.setDate(from.getDate() + 2)
    const date = from.toISOString().slice(0, 10)
    const availability = await fetch(`${origin}/api/v1/businesses/${slug}/availability?service_id=${services.services[0].id}&from=${date}&to=${date}`).then(response => response.json()) as { slots: Array<{ start: string }> }
    const denied = await fetch(`${origin}/api/v1/businesses/${slug}/booking-intents`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-daymark-transport': 'widget' },
      body: JSON.stringify({ service_id: services.services[0].id, start: availability.slots[0].start, name: 'Alex Morgan', email: `deny-${Date.now()}@example.com`, session_id: 'deny' }),
    })
    expect(denied.status).toBeGreaterThanOrEqual(400)
  }, 60_000)

  it('rejects confirmation from a GET review and from a POST without the human action', async () => {
    const { admin, slug, workspaceId } = await createBusiness()
    const services = await fetch(`${origin}/api/v1/businesses/${slug}/services`).then(response => response.json()) as { services: Array<{ id: string }> }
    const from = new Date()
    from.setDate(from.getDate() + 3)
    const date = from.toISOString().slice(0, 10)
    const availability = await fetch(`${origin}/api/v1/businesses/${slug}/availability?service_id=${services.services[0].id}&from=${date}&to=${date}`).then(response => response.json()) as { slots: Array<{ start: string }> }
    const prepared = await fetch(`${origin}/api/v1/businesses/${slug}/booking-intents`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-daymark-transport': 'rest' },
      body: JSON.stringify({ service_id: services.services[0].id, start: availability.slots[0].start, name: 'Alex Morgan', email: `review-${Date.now()}@example.com`, session_id: 'review' }),
    }).then(response => response.json()) as { review_url: string }
    const token = prepared.review_url.split('/approve/')[1]
    const prefetch = await fetch(`${origin}/api/approve?token=${encodeURIComponent(token)}`)
    const prefetchBody = await prefetch.json() as { approval_nonce?: string | null }
    expect(prefetchBody.approval_nonce ?? null).toBeNull()
    const forged = await fetch(`${origin}/api/approve`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin },
      body: JSON.stringify({ token, name: 'Alex Morgan', email: `forged-${Date.now()}@example.com`, idempotency_key: `forged-${Date.now()}` }),
    })
    expect(forged.status).toBeGreaterThanOrEqual(400)
    const { data: bookings } = await admin.from('bookings').select('id').eq('workspace_id', workspaceId)
    expect(bookings ?? []).toHaveLength(0)
  }, 60_000)
})
