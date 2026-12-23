import { listPublicServices, channelFromTransport } from '@/lib/server/public'
import { fail, json, rateLimit, requestId } from '@/lib/server/http'

export async function GET(request: Request, context: { params: Promise<{ slug: string }> }) {
  const id = requestId(request)
  try {
    const { slug } = await context.params
    await rateLimit(`services:${slug}:${request.headers.get('x-forwarded-for') ?? 'local'}`)
    const url = new URL(request.url)
    const transport = request.headers.get('x-daymark-transport') ?? 'rest'
    const channel = channelFromTransport(transport, url.searchParams.get('channel'))
    return json(await listPublicServices(slug, channel === 'staff' ? 'website' : channel, transport), 200, id)
  } catch (error) {
    return fail(error, id)
  }
}
