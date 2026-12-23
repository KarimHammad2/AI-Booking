import { resolveBusiness } from '@/lib/server/public'
import { fail, json, rateLimit, requestId } from '@/lib/server/http'
import { listAiTools, loadAiSettings } from '@/lib/server/ai-channels'

export async function GET(request: Request, context: { params: Promise<{ slug: string }> }) {
  const id = requestId(request)
  try {
    const { slug } = await context.params
    await rateLimit(`ai-booking:${slug}`, 60)
    const business = await resolveBusiness(slug, { requirePublished: true })
    const settings = await loadAiSettings(business.id)
    return json({
      website_ai_enabled: settings.website_ai_enabled,
      remote_mcp_enabled: settings.remote_mcp_enabled,
      enquiry_enabled: settings.enquiry_enabled,
      tools: settings.website_ai_enabled ? await listAiTools(business.id, 'webmcp') : [],
    }, 200, id)
  } catch (error) {
    return fail(error, id)
  }
}
