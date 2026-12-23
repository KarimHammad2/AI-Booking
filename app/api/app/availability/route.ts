import { requireMembership } from '@/lib/server/auth'
import { getAvailability } from '@/lib/server/scheduling'
import { fail, json, requestId } from '@/lib/server/http'
import { createAdminClient } from '@/lib/supabase/admin'
import { DaymarkError } from '@/lib/server/errors'

export async function GET(request: Request) {
  const id = requestId(request)
  try {
    const url = new URL(request.url)
    const workspaceId = url.searchParams.get('workspaceId') ?? ''
    await requireMembership(workspaceId)
    const serviceName = url.searchParams.get('service') ?? ''
    const date = url.searchParams.get('date') ?? ''
    const ignore = url.searchParams.get('ignore') ?? undefined
    const admin = createAdminClient()
    const { data: service } = await admin.from('services').select('id').eq('workspace_id', workspaceId).eq('name', serviceName).maybeSingle()
    if (!service) throw new DaymarkError('not_found', 'Service not found.')
    const result = await getAvailability({ workspaceId, serviceId: service.id, from: date, to: date, channel: 'staff', ignoreBookingId: ignore })
    return json({ times: result.slots.map(slot => slot.local_time), timezone: result.timezone }, 200, id)
  } catch (error) {
    return fail(error, id)
  }
}
