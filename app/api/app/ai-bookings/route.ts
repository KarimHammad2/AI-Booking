import { requireMembership } from '@/lib/server/auth'
import { fail, json, requestId } from '@/lib/server/http'
import { DaymarkError } from '@/lib/server/errors'
import { createAdminClient } from '@/lib/supabase/admin'
import { bumpAiRevision, loadAiSettings } from '@/lib/server/ai-channels'
import { loadConnectionState, recordBrowserEvidence, verifyRemoteMcp, verifyWebsiteAi } from '@/lib/server/ai-verify'
import { listActivity, loadTimeline } from '@/lib/server/ai-activity'
import { checkSimulationAvailability, confirmSimulation, startSimulation, type SimulationScenario } from '@/lib/server/ai-simulation'
import { hashToken, randomToken } from '@/lib/server/crypto'
import type { Period } from '@/lib/ai-booking-offer'

export async function GET(request: Request) {
  const id = requestId(request)
  try {
    const url = new URL(request.url)
    const workspaceId = url.searchParams.get('workspaceId') ?? ''
    await requireMembership(workspaceId)
    const view = url.searchParams.get('view') ?? 'setup'
    if (view === 'activity') {
      const environment = url.searchParams.get('environment') === 'test' ? 'test' : 'live'
      const journeyId = url.searchParams.get('journeyId')
      if (journeyId) return json(await loadTimeline(workspaceId, environment, journeyId), 200, id)
      return json(await listActivity({
        workspaceId,
        environment,
        from: url.searchParams.get('from') ?? undefined,
        to: url.searchParams.get('to') ?? undefined,
        connection: url.searchParams.get('connection') ?? undefined,
        status: url.searchParams.get('status') ?? undefined,
        service: url.searchParams.get('service') ?? undefined,
        query: url.searchParams.get('q') ?? undefined,
        page: Number(url.searchParams.get('page') ?? '1'),
        journeyId: url.searchParams.get('id') ?? undefined,
      }), 200, id)
    }
    return json(await loadConnectionState(workspaceId), 200, id)
  } catch (error) {
    return fail(error, id)
  }
}

export async function POST(request: Request) {
  const id = requestId(request)
  try {
    const body = await request.json() as Record<string, unknown>
    const workspaceId = String(body.workspaceId ?? '')
    const membership = await requireMembership(workspaceId)
    const action = String(body.action ?? '')
    const admin = createAdminClient()

    if (action === 'update_settings') {
      if (membership.role !== 'owner') throw new DaymarkError('forbidden', 'Only an owner can change AI booking settings.')
      await loadAiSettings(workspaceId)
      const patch: { website_ai_enabled?: boolean; remote_mcp_enabled?: boolean; enquiry_enabled?: boolean } = {}
      if (typeof body.website_ai_enabled === 'boolean') patch.website_ai_enabled = body.website_ai_enabled
      if (typeof body.remote_mcp_enabled === 'boolean') patch.remote_mcp_enabled = body.remote_mcp_enabled
      if (typeof body.enquiry_enabled === 'boolean') patch.enquiry_enabled = body.enquiry_enabled
      if (Object.keys(patch).length) {
        const { error } = await admin.from('ai_booking_settings').update(patch).eq('workspace_id', workspaceId)
        if (error) throw new DaymarkError('validation_error', 'Could not save AI booking settings.')
      }
      if (Array.isArray(body.services)) {
        for (const item of body.services as Array<{ id?: string; website_ai?: boolean; remote_mcp?: boolean }>) {
          if (!item.id) continue
          const website = Boolean(item.website_ai)
          const remote = Boolean(item.remote_mcp)
          await admin.from('services').update({
            channel_webmcp: website,
            channel_remote_mcp: remote,
            channel_ai: website || remote,
          }).eq('id', item.id).eq('workspace_id', workspaceId)
        }
      }
      await bumpAiRevision(workspaceId)
      return json(await loadConnectionState(workspaceId), 200, id)
    }

    if (action === 'verify') {
      const { data: workspace } = await admin.from('workspaces').select('slug').eq('id', workspaceId).single()
      if (!workspace) throw new DaymarkError('not_found', 'Business not found.')
      if (body.channel === 'remote_mcp') return json(await verifyRemoteMcp(workspaceId, workspace.slug), 200, id)
      const browser = body.browser && typeof body.browser === 'object' ? body.browser as { supported?: boolean; tools?: string[]; availability?: boolean } : undefined
      return json(await verifyWebsiteAi(workspaceId, workspace.slug, browser), 200, id)
    }

    if (action === 'browser_evidence') {
      return json(await recordBrowserEvidence(workspaceId, {
        supported: Boolean(body.supported),
        tools: Array.isArray(body.tools) ? body.tools.map(String) : [],
        availability: Boolean(body.availability),
      }), 200, id)
    }

    if (action === 'create_client') {
      if (membership.role !== 'owner') throw new DaymarkError('forbidden', 'Only an owner can connect an assistant.')
      const token = randomToken()
      const { data, error } = await admin.from('agent_clients').insert({
        workspace_id: workspaceId,
        name: String(body.name ?? 'External assistant'),
        token_hash: hashToken(token),
        scopes: ['book'],
      }).select('id, name, created_at').single()
      if (error || !data) throw new DaymarkError('validation_error', 'Could not create this assistant connection.')
      await bumpAiRevision(workspaceId)
      return json({ client: data, token, state: await loadConnectionState(workspaceId) }, 200, id)
    }

    if (action === 'revoke_client') {
      if (membership.role !== 'owner') throw new DaymarkError('forbidden', 'Only an owner can revoke an assistant.')
      await admin.from('agent_clients').update({ revoked_at: new Date().toISOString() }).eq('id', String(body.clientId ?? '')).eq('workspace_id', workspaceId)
      await bumpAiRevision(workspaceId)
      return json(await loadConnectionState(workspaceId), 200, id)
    }

    if (action === 'simulate_start') {
      return json(await startSimulation({
        workspaceId,
        connection: body.connection === 'remote_mcp' ? 'remote_mcp' : 'webmcp',
        serviceId: typeof body.serviceId === 'string' ? body.serviceId : undefined,
        scenario: (['normal', 'full_day', 'slot_taken', 'provider_failure'] as SimulationScenario[]).includes(body.scenario as SimulationScenario) ? body.scenario as SimulationScenario : 'normal',
        date: typeof body.date === 'string' ? body.date : undefined,
        period: (['morning', 'afternoon', 'day'] as Period[]).includes(body.period as Period) ? body.period as Period : 'morning',
      }), 200, id)
    }

    if (action === 'simulate_availability') {
      return json(await checkSimulationAvailability({
        workspaceId,
        journeyId: String(body.journeyId ?? ''),
        date: String(body.date ?? ''),
        period: (['morning', 'afternoon', 'day'] as Period[]).includes(body.period as Period) ? body.period as Period : 'day',
      }), 200, id)
    }

    if (action === 'simulate_confirm') {
      const beforeBookings = await admin.from('bookings').select('id', { count: 'exact', head: true }).eq('workspace_id', workspaceId)
      const beforeLeads = await admin.from('leads').select('id', { count: 'exact', head: true }).eq('workspace_id', workspaceId)
      const result = await confirmSimulation({
        workspaceId,
        journeyId: String(body.journeyId ?? ''),
        start: String(body.start ?? ''),
        name: String(body.name ?? ''),
        email: String(body.email ?? ''),
        phone: typeof body.phone === 'string' ? body.phone : undefined,
      })
      const afterBookings = await admin.from('bookings').select('id', { count: 'exact', head: true }).eq('workspace_id', workspaceId)
      const afterLeads = await admin.from('leads').select('id', { count: 'exact', head: true }).eq('workspace_id', workspaceId)
      if ((afterBookings.count ?? 0) !== (beforeBookings.count ?? 0) || (afterLeads.count ?? 0) !== (beforeLeads.count ?? 0)) {
        throw new DaymarkError('conflict', 'A test run changed live records.')
      }
      return json(result, 200, id)
    }

    throw new DaymarkError('validation_error', 'Unknown AI booking action.')
  } catch (error) {
    return fail(error, id)
  }
}
