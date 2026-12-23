import { resolveBusiness, channelFromTransport } from '@/lib/server/public'
import { prepareBooking } from '@/lib/server/booking'
import { fail, json, rateLimit, requestId, appOrigin } from '@/lib/server/http'
import { DaymarkError } from '@/lib/server/errors'
import { requireWidgetSession } from '@/lib/server/widget-session'
import { createAdminClient } from '@/lib/supabase/admin'
import { hashToken } from '@/lib/server/crypto'
import { recordServerEvent } from '@/lib/server/analytics'
import { trackAgentTool } from '@/lib/server/agent-track'

export async function POST(request: Request, context: { params: Promise<{ slug: string }> }) {
  const id = requestId(request)
  try {
    const { slug } = await context.params
    await rateLimit(`intents:${slug}:${request.headers.get('x-forwarded-for') ?? 'local'}`, 30)
    const body = await request.json() as Record<string, unknown>
    if (!body.service_id || !body.start) throw new DaymarkError('validation_error', 'service_id and start are required.')
    const business = await resolveBusiness(slug, { requirePublished: true })
    const transport = request.headers.get('x-daymark-transport') ?? 'rest'
    const widgetToken = request.headers.get('x-daymark-widget-session')
    if (transport === 'widget') await requireWidgetSession(business.id, widgetToken, request)
    let verifiedClientId: string | undefined
    const bearer = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
    if (bearer) {
      const admin = createAdminClient()
      const { data: client } = await admin.from('agent_clients').select('id, workspace_id, revoked_at').eq('token_hash', hashToken(bearer)).maybeSingle()
      if (client && client.workspace_id === business.id && !client.revoked_at) verifiedClientId = client.id
    }
    const channel = channelFromTransport(transport, typeof body.channel === 'string' ? body.channel : null, Boolean(verifiedClientId))
    const started = Date.now()
    const runId = typeof body.agent_run_id === 'string' ? body.agent_run_id : request.headers.get('x-daymark-run-id')
    if (request.headers.get('x-daymark-probe') === 'verify') throw new DaymarkError('forbidden', 'Verification checks cannot prepare a booking.')
    const prepared = await prepareBooking({
      workspaceId: business.id,
      serviceId: String(body.service_id),
      startsAt: String(body.start),
      channel: channel === 'staff' ? 'website' : channel,
      transport,
      sessionId: typeof body.session_id === 'string' && body.session_id ? body.session_id : crypto.randomUUID(),
      analyticsSessionId: typeof body.analytics_session_id === 'string' ? body.analytics_session_id : undefined,
      agentRunId: runId ?? undefined,
      verifiedClientId,
      name: typeof body.name === 'string' ? body.name : undefined,
      email: typeof body.email === 'string' ? body.email : undefined,
      phone: typeof body.phone === 'string' ? body.phone : undefined,
      answers: body.answers && typeof body.answers === 'object' && !Array.isArray(body.answers) ? body.answers as Record<string, unknown> : undefined,
    })
    await recordServerEvent({
      workspaceId: business.id,
      name: 'intent_prepared',
      eventId: `${prepared.intent_id}:intent_prepared`,
      sessionId: typeof body.analytics_session_id === 'string' ? body.analytics_session_id : undefined,
      journeyId: runId,
      serviceId: String(body.service_id),
      transport,
    })
    await recordServerEvent({
      workspaceId: business.id,
      name: 'approval_requested',
      eventId: `${prepared.intent_id}:approval_requested`,
      sessionId: typeof body.analytics_session_id === 'string' ? body.analytics_session_id : undefined,
      journeyId: runId,
      transport,
    })
    await trackAgentTool({
      request,
      workspaceId: business.id,
      tool: 'prepare_booking',
      transport,
      outcome: 'ok',
      started,
      requestId: id,
      runId,
      sessionId: typeof body.analytics_session_id === 'string' ? body.analytics_session_id : undefined,
      intentId: prepared.intent_id,
      journeyOutcome: 'approval_requested',
      clientId: verifiedClientId,
    })
    return json({
      intent_id: prepared.intent_id,
      expires_at: prepared.expires_at,
      status_token: prepared.status_token,
      approval_required: true,
      review_url: `${appOrigin()}${prepared.review_path}`,
      summary: prepared.summary,
      approval_token: transport === 'widget' ? prepared.approval_token : undefined,
    }, 200, id)
  } catch (error) {
    return fail(error, id)
  }
}
