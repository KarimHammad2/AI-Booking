import { createClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'

const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL
const secret = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY
const origin = process.env.NEXT_PUBLIC_APP_ORIGIN ?? 'http://localhost:3000'
const enabled = Boolean(url && secret)

async function createBusiness() {
  const admin = createClient(url!, secret!, { auth: { persistSession: false, autoRefreshToken: false } })
  const email = `agent-${Date.now()}@example.com`
  const { data: created, error } = await admin.auth.admin.createUser({ email, password: 'twelvechars!!', email_confirm: true })
  expect(error).toBeNull()
  const slug = `agent-studio-${Date.now()}`
  const { data: workspaceId, error: workspaceError } = await admin.rpc('daymark_create_workspace', {
    p_user_id: created.user!.id,
    p_name: 'Agent Studio',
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
  return { admin, slug, workspaceId: workspaceId as string }
}

describe.skipIf(!enabled)('agent channels and lifecycle', () => {
  it('prepares an agent booking with no live side effects until the customer approves', async () => {
    const { admin, slug, workspaceId } = await createBusiness()
    const services = await fetch(`${origin}/api/v1/businesses/${slug}/services?channel=ai`).then(response => response.json()) as { services: Array<{ id: string }> }
    const from = new Date()
    from.setDate(from.getDate() + 3)
    const date = from.toISOString().slice(0, 10)
    const availability = await fetch(`${origin}/api/v1/businesses/${slug}/availability?service_id=${services.services[0].id}&from=${date}&to=${date}&channel=ai`).then(response => response.json()) as { slots: Array<{ start: string }> }
    expect(availability.slots.length).toBeGreaterThan(0)

    const preparedResponse = await fetch(`${origin}/api/v1/businesses/${slug}/booking-intents`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-daymark-transport': 'rest' },
      body: JSON.stringify({ service_id: services.services[0].id, start: availability.slots[0].start, name: 'Alex Morgan', email: `alex-${Date.now()}@example.com`, session_id: 'agent-1' }),
    })
    const prepared = await preparedResponse.json() as { intent_id: string; review_url: string; approval_token?: string; status_token: string }
    expect(preparedResponse.ok).toBe(true)
    expect(prepared.approval_token).toBeUndefined()
    expect(prepared.review_url).toContain('/approve/')

    const { data: before } = await admin.from('bookings').select('id').eq('workspace_id', workspaceId)
    expect(before ?? []).toHaveLength(0)

    const denied = await fetch(`${origin}/api/v1/businesses/${slug}/booking-intents/${prepared.intent_id}/confirm`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'idempotency-key': `deny-${Date.now()}`, 'x-daymark-transport': 'rest' },
      body: JSON.stringify({ approval_token: 'forged' }),
    })
    expect(denied.status).toBeGreaterThanOrEqual(400)

    const token = prepared.review_url.split('/approve/')[1]
    const review = await fetch(`${origin}/api/approve?token=${encodeURIComponent(token)}`, { headers: { 'x-daymark-review': '1', origin } })
    const reviewBody = await review.json() as { approval_nonce: string }
    const approved = await fetch(`${origin}/api/approve`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin, 'x-daymark-human': '1' },
      body: JSON.stringify({ token, name: 'Alex Morgan', email: `alex-approved-${Date.now()}@example.com`, idempotency_key: `approve-${Date.now()}`, approval_nonce: reviewBody.approval_nonce }),
    })
    expect(approved.ok).toBe(true)
    const { data: after } = await admin.from('bookings').select('id, source, status').eq('workspace_id', workspaceId).eq('status', 'confirmed')
    expect(after).toHaveLength(1)
    expect(after?.[0]?.source).toBe('Unknown')
    const { data: leads } = await admin.from('leads').select('id').eq('workspace_id', workspaceId)
    expect(leads).toHaveLength(1)
  }, 60_000)

  it('retries confirmation, cancels twice and keeps a busy reschedule on the original slot', async () => {
    const { admin, slug, workspaceId } = await createBusiness()
    const services = await fetch(`${origin}/api/v1/businesses/${slug}/services`, { headers: { 'x-daymark-transport': 'widget' } }).then(response => response.json()) as { services: Array<{ id: string }> }
    const from = new Date()
    from.setDate(from.getDate() + 4)
    const date = from.toISOString().slice(0, 10)
    const availability = await fetch(`${origin}/api/v1/businesses/${slug}/availability?service_id=${services.services[0].id}&from=${date}&to=${date}`, { headers: { 'x-daymark-transport': 'widget' } }).then(response => response.json()) as { slots: Array<{ start: string; local_time: string }> }
    const first = availability.slots[0]
    const second = availability.slots[1]
    expect(second).toBeTruthy()

    const session = await fetch(`${origin}/api/v1/businesses/${slug}/widget-session`, { method: 'POST' }).then(response => response.json()) as { session_token: string }
    const prepare = async (slot: { start: string }, email: string) => {
      const response = await fetch(`${origin}/api/v1/businesses/${slug}/booking-intents`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-daymark-transport': 'widget', 'x-daymark-widget-session': session.session_token },
        body: JSON.stringify({ service_id: services.services[0].id, start: slot.start, name: 'Jamie Guest', email, session_id: email }),
      })
      return response.json() as Promise<{ intent_id: string; approval_token: string }>
    }

    const firstIntent = await prepare(first, `one-${Date.now()}@example.com`)
    const key = `same-${Date.now()}`
    const confirm = () => fetch(`${origin}/api/v1/businesses/${slug}/booking-intents/${firstIntent.intent_id}/confirm`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'idempotency-key': key, 'x-daymark-transport': 'widget', 'x-daymark-widget-session': session.session_token },
      body: JSON.stringify({ approval_token: firstIntent.approval_token }),
    })
    const winner = await confirm()
    const retry = await confirm()
    const doubleClick = await fetch(`${origin}/api/v1/businesses/${slug}/booking-intents/${firstIntent.intent_id}/confirm`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'idempotency-key': `double-${Date.now()}`, 'x-daymark-transport': 'widget', 'x-daymark-widget-session': session.session_token },
      body: JSON.stringify({ approval_token: firstIntent.approval_token }),
    })
    expect(winner.ok).toBe(true)
    expect(retry.ok).toBe(true)
    expect(doubleClick.ok).toBe(true)
    const winnerBody = await winner.json() as { booking_id: string }
    const retryBody = await retry.json() as { booking_id: string }
    const doubleBody = await doubleClick.json() as { booking_id: string }
    expect(retryBody.booking_id).toBe(winnerBody.booking_id)
    expect(doubleBody.booking_id).toBe(winnerBody.booking_id)

    const secondIntent = await prepare(second, `two-${Date.now()}@example.com`)
    const secondConfirm = await fetch(`${origin}/api/v1/businesses/${slug}/booking-intents/${secondIntent.intent_id}/confirm`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'idempotency-key': `second-${Date.now()}`, 'x-daymark-transport': 'widget', 'x-daymark-widget-session': session.session_token },
      body: JSON.stringify({ approval_token: secondIntent.approval_token }),
    })
    expect(secondConfirm.ok).toBe(true)
    const secondBody = await secondConfirm.json() as { booking_id: string }

    const busyMove = await admin.rpc('daymark_reschedule_booking', {
      p_workspace_id: workspaceId,
      p_booking_id: winnerBody.booking_id,
      p_starts_at: second.start,
      p_ends_at: new Date(new Date(second.start).getTime() + 30 * 60_000).toISOString(),
      p_local_date: date,
      p_local_time: second.local_time,
      p_timezone: 'Europe/London',
    })
    expect(busyMove.error).toBeTruthy()
    const { data: original } = await admin.from('bookings').select('starts_at').eq('id', winnerBody.booking_id).single()
    expect(new Date(original!.starts_at).getTime()).toBe(new Date(first.start).getTime())

    const cancelOnce = await admin.rpc('daymark_cancel_booking', { p_workspace_id: workspaceId, p_booking_id: secondBody.booking_id, p_actor_key: 'test', p_idempotency_key: `cancel-${Date.now()}` })
    const cancelTwice = await admin.rpc('daymark_cancel_booking', { p_workspace_id: workspaceId, p_booking_id: secondBody.booking_id, p_actor_key: 'test', p_idempotency_key: `cancel-again-${Date.now()}` })
    expect(cancelOnce.error).toBeNull()
    expect(cancelTwice.error).toBeNull()
    const { data: cancelled } = await admin.from('bookings').select('status').eq('id', secondBody.booking_id).single()
    expect(cancelled?.status).toBe('cancelled')
  }, 60_000)

  it('discovers MCP tools, serves OpenAPI and keeps the Willow demo off live tables', async () => {
    const { slug } = await createBusiness()
    const openapi = await fetch(`${origin}/api/v1/openapi`)
    expect(openapi.ok).toBe(true)
    const spec = await openapi.json() as { openapi: string }
    expect(spec.openapi).toBe('3.1.0')

    const mcp = await fetch(`${origin}/mcp/${slug}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'daymark-test', version: '1.0.0' } } }),
    })
    expect(mcp.ok).toBe(true)
    const mcpText = await mcp.text()
    expect(mcpText).toMatch(/daymark|protocolVersion|serverInfo/)

    const demo = await fetch(`${origin}/book/willow-nursery`)
    expect(demo.ok).toBe(true)
    const liveWillow = await fetch(`${origin}/api/v1/businesses/willow-nursery/services`)
    expect(liveWillow.status).toBe(404)

    const embed = await fetch(`${origin}/embed/${slug}`)
    expect(embed.ok).toBe(true)
    expect(embed.headers.get('content-security-policy') ?? '').toContain('frame-ancestors')
  }, 60_000)
})
