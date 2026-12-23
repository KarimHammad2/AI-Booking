import { resolveBusiness } from '@/lib/server/public'
import { createAdminClient } from '@/lib/supabase/admin'
import { fail, json, rateLimit, requestId } from '@/lib/server/http'
import { DaymarkError } from '@/lib/server/errors'

export async function POST(request: Request, context: { params: Promise<{ slug: string }> }) {
  const id = requestId(request)
  try {
    const { slug } = await context.params
    await rateLimit(`widget-seen:${slug}:${request.headers.get('x-forwarded-for') ?? 'local'}`, 60)
    const body = await request.json().catch(() => ({})) as { installation_id?: string }
    const business = await resolveBusiness(slug, { requirePublished: true })
    const widget = 'widget' in business ? business.widget : null
    if (!widget?.public_installation_id) throw new DaymarkError('not_found', 'This booking page is not available.')
    if (body.installation_id && body.installation_id !== widget.public_installation_id) {
      throw new DaymarkError('forbidden', 'This installation does not match the booking page.')
    }
    const origin = request.headers.get('origin') || request.headers.get('referer') || ''
    let host = ''
    try { host = origin ? new URL(origin).origin : '' } catch { host = '' }
    const admin = createAdminClient()
    await admin.from('widget_settings').update({
      last_seen_at: new Date().toISOString(),
      last_seen_origin: host || null,
    }).eq('workspace_id', business.id)
    return json({ ok: true }, 200, id)
  } catch (error) {
    return fail(error, id)
  }
}
