import { bookingStatus } from '@/lib/server/booking'
import { fail, json, requestId } from '@/lib/server/http'
import { DaymarkError } from '@/lib/server/errors'

export async function GET(request: Request, context: { params: Promise<{ intentId: string }> }) {
  const id = requestId(request)
  try {
    const { intentId } = await context.params
    const token = new URL(request.url).searchParams.get('status_token') || request.headers.get('x-daymark-status-token')
    if (!token) throw new DaymarkError('approval_required', 'A status capability is required.')
    return json(await bookingStatus(intentId, token), 200, id)
  } catch (error) {
    return fail(error, id)
  }
}
