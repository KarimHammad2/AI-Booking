import { recordServerEvent } from '@/lib/server/analytics'
import { fail, json, requestId } from '@/lib/server/http'
import { DaymarkError } from '@/lib/server/errors'
import { createAdminClient } from '@/lib/supabase/admin'
import { hashToken } from '@/lib/server/crypto'
import { automationKind } from '@/lib/server/referrers'

export async function POST(request: Request) {
  const id = requestId(request)
  try {
    const secret = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
    if (!secret) throw new DaymarkError('unauthenticated', 'Server traffic authentication failed.')
    const body = await request.json() as { workspace_id?: string; event_id?: string; user_agent?: string }
    if (!body.workspace_id || !body.event_id) throw new DaymarkError('validation_error', 'workspace_id and event_id are required.')
    const admin = createAdminClient()
    const { data: settings } = await admin.from('analytics_settings').select('server_traffic_secret_hash').eq('workspace_id', body.workspace_id).maybeSingle()
    if (!settings?.server_traffic_secret_hash || settings.server_traffic_secret_hash !== hashToken(secret)) {
      throw new DaymarkError('unauthenticated', 'Server traffic authentication failed.')
    }
    const kind = automationKind(body.user_agent) ?? 'unknown'
    await recordServerEvent({
      workspaceId: body.workspace_id,
      name: 'server_fetch',
      eventId: body.event_id,
      metadata: { automation: kind === 'suspected' ? 'suspected' : kind === 'search_crawler' || kind === 'training_crawler' ? 'crawler' : kind },
    })
    return json({ ok: true }, 200, id)
  } catch (error) {
    return fail(error, id)
  }
}
