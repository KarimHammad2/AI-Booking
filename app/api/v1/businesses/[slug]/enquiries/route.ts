import { resolveBusiness } from '@/lib/server/public'
import { createAdminClient } from '@/lib/supabase/admin'
import { fail, json, rateLimit, requestId } from '@/lib/server/http'
import { DaymarkError } from '@/lib/server/errors'

export async function POST(request: Request, context: { params: Promise<{ slug: string }> }) {
  const id = requestId(request)
  try {
    const { slug } = await context.params
    await rateLimit(`enquiry:${slug}`, 20)
    const body = await request.json() as Record<string, string>
    if (!body.name || !body.email || !body.message || body.approved !== 'true') {
      throw new DaymarkError('approval_required', 'An explicit enquiry approval is required.')
    }
    const business = await resolveBusiness(slug, { requirePublished: true })
    const admin = createAdminClient()
    const email = body.email.trim()
    const { data: existing } = await admin.from('leads').select('id').eq('workspace_id', business.id).eq('email_normalized', email.toLowerCase()).maybeSingle()
    let leadId = existing?.id
    if (existing) {
      await admin.from('leads').update({ enquiry: body.message, last_activity_at: new Date().toISOString() }).eq('id', existing.id)
      await admin.from('lead_events').insert({ workspace_id: business.id, lead_id: existing.id, kind: 'enquiry', body: body.message })
    } else {
      const { data } = await admin.from('leads').insert({
        workspace_id: business.id,
        email,
        email_normalized: email.toLowerCase(),
        name: body.name,
        phone: body.phone ?? '',
        first_source: 'Website',
        stage: 'New',
        enquiry: body.message,
      }).select('id').single()
      if (data) await admin.from('lead_events').insert({ workspace_id: business.id, lead_id: data.id, kind: 'enquiry', body: body.message })
      leadId = data?.id
    }
    await admin.from('outbox_jobs').insert({
      workspace_id: business.id,
      kind: 'crm_enquiry',
      entity_type: 'lead',
      entity_id: leadId ?? business.id,
      dedupe_key: `${business.id}:enquiry:${email.toLowerCase()}:${Date.now()}`,
      payload: { email },
    })
    return json({ ok: true }, 200, id)
  } catch (error) {
    return fail(error, id)
  }
}
