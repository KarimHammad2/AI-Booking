import { confirmIntentByApprovalToken, declineIntentByApprovalToken } from '@/lib/server/booking'
import { createAdminClient } from '@/lib/supabase/admin'
import { assertSameOrigin, fail, json, rateLimit, requestId } from '@/lib/server/http'
import { DaymarkError } from '@/lib/server/errors'
import { hashToken } from '@/lib/server/crypto'
import { normalizeWidgetConfig } from '@/lib/widget-config'
import { consumeApprovalNonce, issueApprovalNonce } from '@/lib/server/widget-session'

export async function GET(request: Request) {
  const id = requestId(request)
  try {
    const token = new URL(request.url).searchParams.get('token')
    if (!token) throw new DaymarkError('validation_error', 'Approval token is required.')
    const admin = createAdminClient()
    const { data: intent } = await admin.from('booking_intents').select('id, status, expires_at, local_date, local_time, timezone, contact_name, contact_email, contact_phone, answers, workspace_id, service_id').eq('approval_token_hash', hashToken(token)).maybeSingle()
    if (!intent) throw new DaymarkError('not_found', 'This approval link is not valid.')
    const review = request.headers.get('x-daymark-review') === '1'
    const nonce = review && intent.status === 'pending_approval' ? await issueApprovalNonce(intent.id) : null
    const [{ data: workspace }, { data: service }, { data: widget }] = await Promise.all([
      admin.from('workspaces').select('name, location, timezone').eq('id', intent.workspace_id).single(),
      admin.from('services').select('name, duration_minutes, location').eq('id', intent.service_id).single(),
      admin.from('widget_settings').select('heading, button_label, accent, show_service_details, show_branding, config').eq('workspace_id', intent.workspace_id).maybeSingle(),
    ])
    const config = normalizeWidgetConfig(widget?.config, widget ?? undefined)
    return json({
      status: intent.status,
      expires_at: intent.expires_at,
      summary: {
        business: workspace?.name,
        location: service?.location || workspace?.location,
        service: service?.name,
        duration_minutes: service?.duration_minutes,
        date: intent.local_date,
        time: String(intent.local_time).slice(0, 5),
        timezone: intent.timezone,
        name: intent.contact_name,
        email: intent.contact_email,
        phone: intent.contact_phone,
        answers: intent.answers,
        fields: config.fields,
        share: ['name', 'email', 'phone'],
      },
      approval_nonce: nonce,
    }, 200, id)
  } catch (error) {
    return fail(error, id)
  }
}

export async function POST(request: Request) {
  const id = requestId(request)
  try {
    assertSameOrigin(request)
    if (request.headers.get('x-daymark-human') !== '1') throw new DaymarkError('approval_required', 'Confirm this booking on the review page.')
    await rateLimit(`approve:${request.headers.get('x-forwarded-for') ?? 'local'}`, 20)
    const body = await request.json() as { token?: string; name?: string; email?: string; phone?: string; answers?: Record<string, unknown>; idempotency_key?: string; approval_nonce?: string; decline?: boolean }
    if (!body.token) throw new DaymarkError('approval_required', 'Customer approval is required.')
    const admin = createAdminClient()
    const { data: intent } = await admin.from('booking_intents').select('id').eq('approval_token_hash', hashToken(body.token)).maybeSingle()
    if (!intent) throw new DaymarkError('not_found', 'This approval link is not valid.')
    await consumeApprovalNonce(intent.id, body.approval_nonce ?? null)
    if (body.decline) {
      const declined = await declineIntentByApprovalToken(body.token)
      return json(declined, 200, id)
    }
    const result = await confirmIntentByApprovalToken(body.token, body.idempotency_key || crypto.randomUUID(), {
      name: String(body.name ?? ''),
      email: String(body.email ?? ''),
      phone: body.phone,
      answers: body.answers,
    })
    return json({ booking_id: result.booking_id, status: result.status, reference: result.public_reference }, 200, id)
  } catch (error) {
    return fail(error, id)
  }
}
