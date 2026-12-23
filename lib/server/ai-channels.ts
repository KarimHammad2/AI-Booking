import { createAdminClient } from '@/lib/supabase/admin'
import { DaymarkError } from '@/lib/server/errors'
import { fingerprint } from '@/lib/server/crypto'
import { appOrigin } from '@/lib/server/http'
import type { Channel } from '@/lib/server/scheduling'

export type AiChannel = 'webmcp' | 'remote_mcp'
export type ConnectionStatus = 'Off' | 'Setup required' | 'Enabled · unverified' | 'Verified' | 'Needs attention'

export type AiSettings = {
  workspace_id: string
  website_ai_enabled: boolean
  remote_mcp_enabled: boolean
  enquiry_enabled: boolean
  config_revision: number
}

export function aiChannelFromTransport(transport: string | null | undefined): AiChannel | null {
  if (transport === 'webmcp') return 'webmcp'
  if (transport === 'mcp' || transport === 'remote_mcp') return 'remote_mcp'
  return null
}

export async function loadAiSettings(workspaceId: string): Promise<AiSettings> {
  const admin = createAdminClient()
  const { data } = await admin.from('ai_booking_settings').select('*').eq('workspace_id', workspaceId).maybeSingle()
  if (data) return data
  const inserted = await admin.from('ai_booking_settings').insert({ workspace_id: workspaceId }).select('*').single()
  if (!inserted.data) throw new DaymarkError('not_found', 'AI booking settings are not available.')
  return inserted.data
}

export async function bumpAiRevision(workspaceId: string) {
  const admin = createAdminClient()
  const settings = await loadAiSettings(workspaceId)
  await admin.from('ai_booking_settings').update({ config_revision: settings.config_revision + 1 }).eq('workspace_id', workspaceId)
}

export function serviceAllowedForAi(
  service: { active: boolean; archived_at?: string | null; channel_ai: boolean; channel_webmcp?: boolean; channel_remote_mcp?: boolean },
  channel: AiChannel | null,
) {
  if (!service.active || service.archived_at) return false
  if (!service.channel_ai) return false
  if (channel === 'webmcp') return service.channel_webmcp !== false
  if (channel === 'remote_mcp') return service.channel_remote_mcp !== false
  return Boolean(service.channel_webmcp !== false || service.channel_remote_mcp !== false)
}

export async function assertAiChannel(workspaceId: string, transport: string | null | undefined, channel: Channel) {
  if (channel !== 'ai' && channel !== 'unknown') return loadAiSettings(workspaceId)
  const settings = await loadAiSettings(workspaceId)
  const aiChannel = aiChannelFromTransport(transport)
  if (aiChannel === 'webmcp' && !settings.website_ai_enabled) {
    throw new DaymarkError('channel_disabled', 'Website AI booking is turned off for this business.')
  }
  if (aiChannel === 'remote_mcp' && !settings.remote_mcp_enabled) {
    throw new DaymarkError('channel_disabled', 'External AI assistant booking is turned off for this business.')
  }
  if (!aiChannel && channel === 'ai' && !settings.website_ai_enabled && !settings.remote_mcp_enabled) {
    throw new DaymarkError('channel_disabled', 'AI booking is turned off for this business.')
  }
  return settings
}

export async function assertAiService(workspaceId: string, serviceId: string, transport: string | null | undefined, channel: Channel) {
  await assertAiChannel(workspaceId, transport, channel)
  if (channel !== 'ai' && channel !== 'unknown') return
  const admin = createAdminClient()
  const { data: service } = await admin.from('services').select('id, active, archived_at, channel_ai, channel_webmcp, channel_remote_mcp').eq('id', serviceId).eq('workspace_id', workspaceId).maybeSingle()
  if (!service || !serviceAllowedForAi(service, aiChannelFromTransport(transport))) {
    throw new DaymarkError('channel_disabled', 'This service cannot be booked through this AI connection.')
  }
}

export async function configFingerprint(workspaceId: string) {
  const admin = createAdminClient()
  const settings = await loadAiSettings(workspaceId)
  const [{ data: workspace }, { data: widget }, { data: services }] = await Promise.all([
    admin.from('workspaces').select('slug, timezone, active').eq('id', workspaceId).single(),
    admin.from('widget_settings').select('published, public_installation_id').eq('workspace_id', workspaceId).maybeSingle(),
    admin.from('services').select('id, active, channel_ai, channel_webmcp, channel_remote_mcp, archived_at').eq('workspace_id', workspaceId).is('archived_at', null),
  ])
  return {
    revision: settings.config_revision,
    hash: fingerprint({
      settings,
      slug: workspace?.slug,
      timezone: workspace?.timezone,
      published: widget?.published,
      installation: widget?.public_installation_id,
      services,
    }),
  }
}

export function connectionUrl(slug: string) {
  return `${appOrigin().replace(/\/$/, '')}/mcp/${slug}`
}

export function bookingPageUrl(slug: string) {
  return `${appOrigin().replace(/\/$/, '')}/book/${slug}`
}

export async function listAiTools(workspaceId: string, channel: AiChannel) {
  const settings = await loadAiSettings(workspaceId)
  const enabled = channel === 'webmcp' ? settings.website_ai_enabled : settings.remote_mcp_enabled
  if (!enabled) return [] as string[]
  const tools = ['list_services', 'get_availability', 'prepare_booking', 'confirm_booking', 'get_booking_status']
  if (settings.enquiry_enabled) tools.push('submit_enquiry')
  return tools
}

export function deriveStatus(input: {
  enabled: boolean
  published: boolean
  hasServices: boolean
  check: { status: string; config_revision: number; failure: string | null } | null
  revision: number
}): ConnectionStatus {
  if (!input.enabled) return 'Off'
  if (!input.published || !input.hasServices) return 'Setup required'
  if (!input.check || input.check.config_revision !== input.revision) return 'Enabled · unverified'
  if (input.check.status === 'Verified') return 'Verified'
  if (input.check.status === 'Needs attention') return 'Needs attention'
  if (input.check.status === 'Enabled · unverified') return 'Enabled · unverified'
  return 'Enabled · unverified'
}
