import { requireMembership } from '@/lib/server/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { assertSameOrigin, fail, json, requestId } from '@/lib/server/http'
import { DaymarkError } from '@/lib/server/errors'
import { runWorker } from '@/lib/server/worker'

export async function POST(request: Request) {
  const id = requestId(request)
  try {
    assertSameOrigin(request)
    const body = await request.json() as { workspaceId?: string; bookingId?: string; step?: 'calendar' | 'crm' }
    if (!body.workspaceId || !body.bookingId) throw new DaymarkError('validation_error', 'workspaceId and bookingId are required.')
    await requireMembership(body.workspaceId)
    const admin = createAdminClient()
    const { data: booking } = await admin.from('bookings').select('id').eq('id', body.bookingId).eq('workspace_id', body.workspaceId).maybeSingle()
    if (!booking) throw new DaymarkError('not_found', 'Booking not found.')
    const kinds = body.step === 'crm' ? ['crm_sync_booking'] : ['calendar_create', 'calendar_update']
    const { data: jobs, error } = await admin.from('outbox_jobs').update({ status: 'queued', run_after: new Date().toISOString(), last_error: null }).eq('workspace_id', body.workspaceId).eq('entity_id', body.bookingId).in('kind', kinds).select('id')
    if (error) throw new DaymarkError('validation_error', 'Could not retry this sync.')
    if (!jobs?.length) throw new DaymarkError('not_found', 'No sync job to retry.')
    await runWorker(5)
    await runWorker(5)
    return json({ ok: true }, 200, id)
  } catch (error) {
    return fail(error, id)
  }
}
