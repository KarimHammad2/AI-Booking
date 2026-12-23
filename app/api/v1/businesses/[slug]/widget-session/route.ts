import { resolveBusiness } from '@/lib/server/public'
import { issueWidgetSession } from '@/lib/server/widget-session'
import { fail, json, rateLimit, requestId } from '@/lib/server/http'

export async function POST(request: Request, context: { params: Promise<{ slug: string }> }) {
  const id = requestId(request)
  try {
    const { slug } = await context.params
    await rateLimit(`widget-session:${slug}:${request.headers.get('x-forwarded-for') ?? 'local'}`, 40)
    const business = await resolveBusiness(slug, { requirePublished: true })
    const token = await issueWidgetSession(business.id, request.headers.get('origin'))
    return json({ session_token: token }, 200, id)
  } catch (error) {
    return fail(error, id)
  }
}
