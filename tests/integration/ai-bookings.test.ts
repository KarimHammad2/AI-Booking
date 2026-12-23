import { createClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'

const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL
const secret = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY
const origin = process.env.NEXT_PUBLIC_APP_ORIGIN ?? 'http://localhost:3000'
const enabled = Boolean(url && secret)

async function createBusiness() {
  const admin = createClient(url!, secret!, { auth: { persistSession: false, autoRefreshToken: false } })
  const email = `ai-${Date.now()}@example.com`
  const { data: created } = await admin.auth.admin.createUser({ email, password: 'twelvechars!!', email_confirm: true })
  const slug = `ai-studio-${Date.now()}`
  const { data: workspaceId } = await admin.rpc('daymark_create_workspace', {
    p_user_id: created.user!.id, p_name: 'AI Studio', p_location: 'Leeds', p_slug: slug, p_service_name: 'Consultation', p_duration: 30,
    p_meeting_type: 'In person', p_days_open: [true, true, true, true, true, true, true], p_opening: '09:00', p_closing: '17:00',
  })
  return { admin, slug, workspaceId: workspaceId as string, email }
}

describe.skipIf(!enabled)('AI bookings', () => {
  it('verifies remote MCP with a real client and does not create a booking', async () => {
    const { admin, slug, workspaceId } = await createBusiness()
    const client = new Client({ name: 'daymark-test', version: '1.0.0' })
    const transport = new StreamableHTTPClientTransport(new URL(`${origin}/mcp/${slug}`), {
      requestInit: { headers: { 'x-daymark-probe': 'verify', 'x-daymark-transport': 'mcp' } },
    })
    await client.connect(transport)
    const tools = await client.listTools()
    expect(tools.tools.map(tool => tool.name)).toEqual(expect.arrayContaining(['list_services', 'get_availability', 'prepare_booking', 'confirm_booking', 'get_booking_status']))
    const services = await client.callTool({ name: 'list_services', arguments: {} })
    expect(services.isError).toBeFalsy()
    const listed = JSON.parse((services.content as Array<{ text: string }>)[0].text) as { services: Array<{ id: string }> }
    const from = new Date()
    from.setDate(from.getDate() + 2)
    const date = from.toISOString().slice(0, 10)
    const availability = await client.callTool({ name: 'get_availability', arguments: { service_id: listed.services[0].id, from: date, to: date } })
    expect(availability.isError).toBeFalsy()
    const prepare = await client.callTool({ name: 'prepare_booking', arguments: { service_id: listed.services[0].id, start: `${date}T10:00:00.000Z` } })
    expect(prepare.isError).toBe(true)
    expect(JSON.stringify(prepare)).toMatch(/Verification|forbidden|cannot prepare/i)
    const { data: bookings } = await admin.from('bookings').select('id').eq('workspace_id', workspaceId)
    const { data: leads } = await admin.from('leads').select('id').eq('workspace_id', workspaceId)
    expect(bookings ?? []).toHaveLength(0)
    expect(leads ?? []).toHaveLength(0)
    await transport.close()
    await client.close()
  }, 60_000)

  it('rejects a disabled website AI channel and a disabled service on the server', async () => {
    const { admin, slug, workspaceId } = await createBusiness()
    await admin.from('ai_booking_settings').upsert({ workspace_id: workspaceId, website_ai_enabled: false, remote_mcp_enabled: true })
    const denied = await fetch(`${origin}/api/v1/businesses/${slug}/services?channel=ai`, { headers: { 'x-daymark-transport': 'webmcp' } })
    expect(denied.status).toBeGreaterThanOrEqual(400)
    await admin.from('ai_booking_settings').update({ website_ai_enabled: true }).eq('workspace_id', workspaceId)
    const { data: services } = await admin.from('services').select('id').eq('workspace_id', workspaceId)
    await admin.from('services').update({ channel_webmcp: false, channel_ai: true, channel_remote_mcp: true }).eq('id', services![0].id)
    const from = new Date()
    from.setDate(from.getDate() + 2)
    const date = from.toISOString().slice(0, 10)
    const availability = await fetch(`${origin}/api/v1/businesses/${slug}/availability?service_id=${services![0].id}&from=${date}&to=${date}&channel=ai`, { headers: { 'x-daymark-transport': 'webmcp' } })
    expect(availability.status).toBeGreaterThanOrEqual(400)
  }, 60_000)

  it('keeps a completed simulation out of live bookings, leads and analytics', async () => {
    const { admin, workspaceId } = await createBusiness()
    const { data: services } = await admin.from('services').select('id, name').eq('workspace_id', workspaceId)
    const started = await admin.from('ai_test_journeys').insert({
      workspace_id: workspaceId,
      connection: 'webmcp',
      service_id: services![0].id,
      service_name: services![0].name,
      scenario: 'normal',
      outcome: 'confirmed',
      customer_name: 'Alex Morgan',
    }).select('id').single()
    expect(started.data?.id).toBeTruthy()
    const { data: liveRuns } = await admin.from('agent_runs').select('id').eq('workspace_id', workspaceId).eq('environment', 'live')
    const { data: bookings } = await admin.from('bookings').select('id').eq('workspace_id', workspaceId)
    const { data: leads } = await admin.from('leads').select('id').eq('workspace_id', workspaceId)
    expect(liveRuns ?? []).toHaveLength(0)
    expect(bookings ?? []).toHaveLength(0)
    expect(leads ?? []).toHaveLength(0)
  }, 60_000)

  it('completes an approved remote MCP booking and records the live journey', async () => {
    const { admin, slug, workspaceId } = await createBusiness()
    const client = new Client({ name: 'daymark-live-test', version: '1.0.0' })
    const runId = `live-${Date.now()}`
    const transport = new StreamableHTTPClientTransport(new URL(`${origin}/mcp/${slug}`), {
      requestInit: { headers: { 'x-daymark-transport': 'mcp', 'x-daymark-run-id': runId } },
    })
    await client.connect(transport)
    const services = await client.callTool({ name: 'list_services', arguments: {} })
    const listed = JSON.parse((services.content as Array<{ text: string }>)[0].text) as { services: Array<{ id: string }> }
    const from = new Date()
    from.setDate(from.getDate() + 3)
    const date = from.toISOString().slice(0, 10)
    const availability = await client.callTool({ name: 'get_availability', arguments: { service_id: listed.services[0].id, from: date, to: date } })
    const slots = JSON.parse((availability.content as Array<{ text: string }>)[0].text) as { slots: Array<{ start: string }> }
    expect(slots.slots.length).toBeGreaterThan(0)
    const prepared = await client.callTool({
      name: 'prepare_booking',
      arguments: { service_id: listed.services[0].id, start: slots.slots[0].start, name: 'Alex Morgan', email: `alex-${Date.now()}@example.com`, session_id: runId },
    })
    const intent = JSON.parse((prepared.content as Array<{ text: string }>)[0].text) as { review_url: string; intent_id: string }
    const { data: before } = await admin.from('bookings').select('id').eq('workspace_id', workspaceId)
    expect(before ?? []).toHaveLength(0)
    const token = intent.review_url.split('/approve/')[1]
    const review = await fetch(`${origin}/api/approve?token=${encodeURIComponent(token)}`, { headers: { 'x-daymark-review': '1', origin } })
    const reviewBody = await review.json() as { approval_nonce: string }
    const approved = await fetch(`${origin}/api/approve`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin, 'x-daymark-human': '1' },
      body: JSON.stringify({ token, name: 'Alex Morgan', email: `alex-approved-${Date.now()}@example.com`, idempotency_key: `mcp-${Date.now()}`, approval_nonce: reviewBody.approval_nonce }),
    })
    expect(approved.ok).toBe(true)
    const replay = await fetch(`${origin}/api/approve`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin, 'x-daymark-human': '1' },
      body: JSON.stringify({ token, name: 'Alex Morgan', email: `alex-replay-${Date.now()}@example.com`, idempotency_key: `mcp-replay-${Date.now()}`, approval_nonce: reviewBody.approval_nonce }),
    })
    expect(replay.status).toBeGreaterThanOrEqual(400)
    const { data: bookings } = await admin.from('bookings').select('id, source, transport, public_reference').eq('workspace_id', workspaceId)
    expect(bookings).toHaveLength(1)
    expect(bookings?.[0]?.transport).toBe('mcp')
    const { data: runs } = await admin.from('agent_runs').select('id, outcome, booking_id, transport').eq('workspace_id', workspaceId).eq('run_id', runId)
    expect(runs?.[0]?.booking_id).toBe(bookings?.[0]?.id)
    await transport.close()
    await client.close()
  }, 60_000)
})
