import { recordAgentCall, recordServerEvent } from '@/lib/server/analytics'

export function runIdFrom(request: Request, fallback?: string | null) {
  return request.headers.get('x-daymark-run-id')
    || fallback
    || crypto.randomUUID()
}

export async function trackAgentTool(input: {
  request: Request
  workspaceId: string
  tool: string
  transport: string
  outcome: string
  started: number
  requestId: string
  runId?: string | null
  sessionId?: string | null
  intentId?: string | null
  bookingId?: string | null
  journeyOutcome?: string | null
  clientId?: string | null
  clientEvidence?: string
  serviceId?: string | null
}) {
  const transport = input.transport
  if (input.request.headers.get('x-daymark-probe') === 'verify') return
  if (transport !== 'mcp' && transport !== 'webmcp' && !(transport === 'rest' && input.clientId) && transport !== 'agent_rest') return
  await recordAgentCall({
    workspaceId: input.workspaceId,
    runId: input.runId || runIdFrom(input.request, input.sessionId),
    tool: input.tool,
    transport: transport === 'rest' ? 'agent_rest' : transport,
    outcome: input.outcome,
    durationMs: Date.now() - input.started,
    requestId: input.requestId,
    clientId: input.clientId,
    clientEvidence: input.clientEvidence ?? (input.clientId ? 'verified' : 'unknown'),
    sessionId: input.sessionId,
    intentId: input.intentId,
    bookingId: input.bookingId,
    journeyOutcome: input.journeyOutcome ?? (input.tool === 'list_services' ? 'discovery' : undefined),
    serviceId: input.serviceId,
    probe: false,
  })
}

export async function trackAvailability(input: {
  workspaceId: string
  sessionId?: string | null
  serviceId: string
  transport: string
  slots: number
  requestId: string
}) {
  await recordServerEvent({
    workspaceId: input.workspaceId,
    name: input.slots === 0 ? 'no_slots_returned' : 'availability_checked',
    eventId: `${input.requestId}:availability`,
    sessionId: input.sessionId,
    serviceId: input.serviceId,
    transport: input.transport,
  })
}
