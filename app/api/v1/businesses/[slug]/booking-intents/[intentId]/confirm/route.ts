import { confirmBooking } from '@/lib/server/booking'
import { fail, json, rateLimit, requestId } from '@/lib/server/http'
import { DaymarkError } from '@/lib/server/errors'
import { requireWidgetSession } from '@/lib/server/widget-session'
import { createAdminClient } from '@/lib/supabase/admin'

export async function GET() {
  return json({ error: { code: 'approval_required', message: 'Confirmation requires an intentional POST after the customer reviews the booking.' } }, 405)
}

export async function POST(request: Request, context: { params: Promise<{ slug: string; intentId: string }> }) {
  const id = requestId(request)
  try {
    const { intentId } = await context.params
    await rateLimit(`confirm:${intentId}`, 20)
    const body = await request.json() as Record<string, unknown>
    const idempotency = request.headers.get('idempotency-key') || (typeof body.idempotency_key === 'string' ? body.idempotency_key : '')
    if (!idempotency) throw new DaymarkError('validation_error', 'An idempotency key is required.')
    if (typeof body.approval_token !== 'string' || !body.approval_token) throw new DaymarkError('approval_required', 'Customer approval is required.')
    if ((request.headers.get('x-daymark-transport') ?? '') !== 'widget') {
      throw new DaymarkError('approval_required', 'Customer approval is required on the Daymark review page.')
    }
    const admin = createAdminClient()
    const { data: intent } = await admin.from('booking_intents').select('workspace_id').eq('id', intentId).maybeSingle()
    if (!intent) throw new DaymarkError('not_found', 'This booking review was not found.')
    await requireWidgetSession(intent.workspace_id, request.headers.get('x-daymark-widget-session'), request)
    const result = await confirmBooking({
      intentId,
      approvalToken: body.approval_token,
      actorKey: typeof body.session_id === 'string' && body.session_id ? body.session_id : 'public',
      idempotencyKey: idempotency,
      name: typeof body.name === 'string' ? body.name : undefined,
      email: typeof body.email === 'string' ? body.email : undefined,
      phone: typeof body.phone === 'string' ? body.phone : undefined,
      answers: body.answers && typeof body.answers === 'object' && !Array.isArray(body.answers) ? body.answers as Record<string, unknown> : undefined,
    })
    return json({ booking_id: result.booking_id, status: result.status, reference: result.public_reference, receipt_token: result.receipt_token }, 200, id)
  } catch (error) {
    return fail(error, id)
  }
}
