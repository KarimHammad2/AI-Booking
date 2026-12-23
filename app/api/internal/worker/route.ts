import { fail, json, requestId } from '@/lib/server/http'
import { DaymarkError } from '@/lib/server/errors'
import { runWorker } from '@/lib/server/worker'

function workerAuthorized(request: Request) {
  const provided = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') || request.headers.get('x-daymark-worker-secret')
  const secrets = [process.env.DAYMARK_WORKER_SECRET, process.env.CRON_SECRET].filter((value): value is string => Boolean(value))
  return Boolean(provided && secrets.includes(provided))
}

async function handleWorker(request: Request) {
  const id = requestId(request)
  try {
    if (!workerAuthorized(request)) throw new DaymarkError('unauthenticated', 'Worker authentication failed.')
    const result = await runWorker(20)
    return json(result, 200, id)
  } catch (error) {
    return fail(error, id)
  }
}

export async function GET(request: Request) {
  return handleWorker(request)
}

export async function POST(request: Request) {
  return handleWorker(request)
}
