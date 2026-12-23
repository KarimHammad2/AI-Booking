import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import { listPublicServices, resolveBusiness } from '@/lib/server/public'
import { getAvailability } from '@/lib/server/scheduling'
import { bookingStatus, prepareBooking } from '@/lib/server/booking'
import { createAdminClient } from '@/lib/supabase/admin'
import { appOrigin } from '@/lib/server/http'
import { DaymarkError } from '@/lib/server/errors'
import { recordAgentCall, recordServerEvent } from '@/lib/server/analytics'
import { assertAiChannel, loadAiSettings } from '@/lib/server/ai-channels'
import { hashToken } from '@/lib/server/crypto'

function text(data: unknown) {
  return { content: [{ type: 'text' as const, text: JSON.stringify(data) }] }
}

export async function resolveMcpClient(request: Request, workspaceId: string) {
  const bearer = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
  if (!bearer) return null
  const admin = createAdminClient()
  const { data: client } = await admin.from('agent_clients').select('id, workspace_id, revoked_at, scopes').eq('token_hash', hashToken(bearer)).maybeSingle()
  if (!client || client.workspace_id !== workspaceId) throw new DaymarkError('forbidden', 'This assistant connection is not valid.')
  if (client.revoked_at) throw new DaymarkError('forbidden', 'This assistant connection has been revoked.')
  return client
}

export function createDaymarkMcp(slug: string, runId = crypto.randomUUID(), options?: { probe?: boolean; clientId?: string | null }) {
  const server = new McpServer({ name: 'daymark', version: '1.0.0' })
  const probe = Boolean(options?.probe)

  async function track(tool: string, outcome: string, started: number, extra?: { sessionId?: string; intentId?: string; journeyOutcome?: string; serviceId?: string }) {
    if (probe) return
    const business = await resolveBusiness(slug, { requirePublished: true })
    await recordAgentCall({
      workspaceId: business.id,
      runId,
      tool,
      transport: 'mcp',
      outcome,
      durationMs: Date.now() - started,
      requestId: `${runId}:${tool}:${started}`,
      sessionId: extra?.sessionId,
      intentId: extra?.intentId,
      journeyOutcome: extra?.journeyOutcome ?? (tool === 'list_services' ? 'discovery' : undefined),
      serviceId: extra?.serviceId,
      clientId: options?.clientId,
      clientEvidence: options?.clientId ? 'verified' : 'unknown',
    })
  }

  async function businessForTools() {
    const business = await resolveBusiness(slug, { requirePublished: true })
    await assertAiChannel(business.id, 'mcp', 'ai')
    return business
  }

  server.registerTool('list_services', {
    description: 'List services this business allows AI agents to book.',
    inputSchema: {},
  }, async () => {
    const started = Date.now()
    await businessForTools()
    const result = await listPublicServices(slug, 'ai', 'mcp')
    await track('list_services', 'ok', started)
    return text({ ...result, run_id: runId })
  })

  server.registerTool('get_availability', {
    description: 'Return available start times for a service in a bounded date window.',
    inputSchema: {
      service_id: z.string(),
      from: z.string(),
      to: z.string(),
    },
  }, async ({ service_id, from, to }) => {
    const started = Date.now()
    const business = await businessForTools()
    const result = await getAvailability({ workspaceId: business.id, serviceId: service_id, from, to, channel: 'ai', transport: 'mcp' })
    const outcome = result.slots.length ? 'ok' : 'no_slots'
    if (!probe) {
      await recordServerEvent({
        workspaceId: business.id,
        name: result.slots.length ? 'availability_checked' : 'no_slots_returned',
        eventId: `${runId}:availability:${started}`,
        journeyId: runId,
        serviceId: service_id,
        transport: 'mcp',
      })
    }
    await track('get_availability', outcome, started, { journeyOutcome: result.slots.length ? undefined : 'no_slots', serviceId: service_id })
    return text({ timezone: result.timezone, slots: result.slots, run_id: runId })
  })

  server.registerTool('prepare_booking', {
    description: 'Prepare a booking for customer review. This does not create an appointment.',
    inputSchema: {
      service_id: z.string(),
      start: z.string(),
      name: z.string().optional(),
      email: z.string().optional(),
      phone: z.string().optional(),
      session_id: z.string().optional(),
    },
  }, async args => {
    const started = Date.now()
    if (probe) throw new DaymarkError('forbidden', 'Verification checks cannot prepare a booking.')
    const business = await businessForTools()
    const prepared = await prepareBooking({
      workspaceId: business.id,
      serviceId: args.service_id,
      startsAt: args.start,
      channel: 'ai',
      transport: 'mcp',
      sessionId: args.session_id || crypto.randomUUID(),
      agentRunId: runId,
      verifiedClientId: options?.clientId ?? undefined,
      name: args.name,
      email: args.email,
      phone: args.phone,
    })
    await recordServerEvent({
      workspaceId: business.id,
      name: 'approval_requested',
      eventId: `${prepared.intent_id}:approval_requested`,
      journeyId: runId,
      serviceId: args.service_id,
      transport: 'mcp',
    })
    await track('prepare_booking', 'ok', started, { sessionId: args.session_id, intentId: prepared.intent_id, journeyOutcome: 'approval_requested', serviceId: args.service_id })
    return text({
      intent_id: prepared.intent_id,
      expires_at: prepared.expires_at,
      status_token: prepared.status_token,
      approval_required: true,
      review_url: `${appOrigin()}${prepared.review_path}`,
      summary: prepared.summary,
      run_id: runId,
    })
  })

  server.registerTool('confirm_booking', {
    description: 'Confirmation requires the customer to approve on the Daymark review page. A model saying yes is not enough.',
    inputSchema: {
      intent_id: z.string(),
    },
  }, async () => {
    const started = Date.now()
    await track('confirm_booking', 'approval_required', started)
    throw new DaymarkError('approval_required', 'Customer approval is required on the Daymark review page.')
  })

  server.registerTool('get_booking_status', {
    description: 'Read the status of one booking attempt using its status capability.',
    inputSchema: {
      intent_id: z.string(),
      status_token: z.string(),
    },
  }, async ({ intent_id, status_token }) => {
    const started = Date.now()
    await businessForTools()
    const result = await bookingStatus(intent_id, status_token)
    await track('get_booking_status', 'ok', started, { intentId: intent_id, journeyOutcome: result.booking ? 'confirmed' : undefined })
    return text(result)
  })

  server.registerTool('submit_enquiry', {
    description: 'Capture an explicitly approved request for contact without creating an appointment.',
    inputSchema: {
      name: z.string(),
      email: z.string(),
      message: z.string(),
      phone: z.string().optional(),
      approved: z.boolean(),
    },
  }, async args => {
    const started = Date.now()
    if (probe) throw new DaymarkError('forbidden', 'Verification checks cannot create an enquiry.')
    if (!args.approved) throw new DaymarkError('approval_required', 'An explicit enquiry approval is required.')
    const business = await businessForTools()
    const settings = await loadAiSettings(business.id)
    if (!settings.enquiry_enabled) throw new DaymarkError('channel_disabled', 'Enquiries are turned off for this business.')
    const admin = createAdminClient()
    const email = args.email.trim()
    const { data: existing } = await admin.from('leads').select('id').eq('workspace_id', business.id).eq('email_normalized', email.toLowerCase()).maybeSingle()
    if (existing) {
      await admin.from('leads').update({ enquiry: args.message, last_activity_at: new Date().toISOString() }).eq('id', existing.id)
    } else {
      await admin.from('leads').insert({
        workspace_id: business.id,
        email,
        email_normalized: email.toLowerCase(),
        name: args.name,
        phone: args.phone ?? '',
        first_source: 'AI agent',
        stage: 'New',
        enquiry: args.message,
      })
    }
    await track('submit_enquiry', 'ok', started)
    return text({ ok: true, run_id: runId })
  })

  return server
}
