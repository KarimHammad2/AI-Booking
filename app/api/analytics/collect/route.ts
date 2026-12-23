import { ingestBrowserBatch, type IngestEvent } from '@/lib/server/analytics'
import { fail, json, rateLimit, requestId, withCors } from '@/lib/server/http'
import { DaymarkError } from '@/lib/server/errors'

export async function OPTIONS(request: Request) {
  return withCors(json({ ok: true }), request)
}

export async function POST(request: Request) {
  const id = requestId(request)
  try {
    await rateLimit(`analytics:${request.headers.get('x-forwarded-for') ?? 'local'}`, 120)
    const body = await request.json() as { installation_id?: string; consent?: string; environment?: string; host_page?: boolean; events?: IngestEvent[] }
    if (!body.installation_id || !Array.isArray(body.events)) throw new DaymarkError('validation_error', 'installation_id and events are required.')
    const consent = body.consent === 'granted' || body.consent === 'denied' ? body.consent : 'unknown'
    const result = await ingestBrowserBatch({
      publicId: body.installation_id,
      origin: request.headers.get('origin'),
      events: body.events,
      consent,
      environment: body.environment === 'test' ? 'test' : 'live',
      userAgent: request.headers.get('user-agent'),
      hostPage: Boolean(body.host_page),
    })
    return withCors(json(result, 200, id), request)
  } catch (error) {
    return withCors(fail(error, id), request)
  }
}
