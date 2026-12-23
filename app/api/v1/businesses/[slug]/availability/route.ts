import { resolveBusiness, channelFromTransport } from '@/lib/server/public'
import { getAvailability } from '@/lib/server/scheduling'
import { fail, json, rateLimit, requestId } from '@/lib/server/http'
import { DaymarkError } from '@/lib/server/errors'
import { addDays } from '@/lib/server/time'
import { trackAgentTool, trackAvailability } from '@/lib/server/agent-track'

export async function GET(request: Request, context: { params: Promise<{ slug: string }> }) {
  const id = requestId(request)
  try {
    const { slug } = await context.params
    await rateLimit(`availability:${slug}:${request.headers.get('x-forwarded-for') ?? 'local'}`, 120)
    const url = new URL(request.url)
    const serviceId = url.searchParams.get('service_id')
    const from = url.searchParams.get('from')
    const to = url.searchParams.get('to') ?? (from ? addDays(from, 0) : null)
    if (!serviceId || !from || !to) throw new DaymarkError('validation_error', 'service_id, from and to are required.')
    if (addDays(from, 31) < to) throw new DaymarkError('validation_error', 'Date range is too large.')
    const business = await resolveBusiness(slug, { requirePublished: true })
    const transport = request.headers.get('x-daymark-transport') ?? 'rest'
    const channel = channelFromTransport(transport, url.searchParams.get('channel'))
    const started = Date.now()
    const result = await getAvailability({ workspaceId: business.id, serviceId, from, to, channel: channel === 'staff' ? 'website' : channel, transport })
    const sessionId = url.searchParams.get('analytics_session_id')
    if (request.headers.get('x-daymark-probe') !== 'verify') await trackAvailability({
      workspaceId: business.id,
      sessionId,
      serviceId,
      transport,
      slots: result.slots.length,
      requestId: id,
    })
    await trackAgentTool({
      request,
      workspaceId: business.id,
      tool: 'get_availability',
      transport,
      outcome: result.slots.length ? 'ok' : 'no_slots',
      started,
      requestId: id,
      sessionId,
      journeyOutcome: result.slots.length ? undefined : 'no_slots',
    })
    return json({
      timezone: result.timezone,
      slots: result.slots.map(slot => ({ start: slot.start, end: slot.end, local_date: slot.local_date, local_time: slot.local_time })),
    }, 200, id)
  } catch (error) {
    return fail(error, id)
  }
}
