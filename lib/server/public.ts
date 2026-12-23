import { createAdminClient } from '@/lib/supabase/admin'
import { DaymarkError } from '@/lib/server/errors'
import type { Channel } from '@/lib/server/scheduling'
import { normalizeWidgetConfig, publicMediaUrl } from '@/lib/widget-config'
import { assertAiChannel, aiChannelFromTransport, serviceAllowedForAi } from '@/lib/server/ai-channels'

function publicLogoUrl(path: string | null) {
  if (!path) return null
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL
  return base ? `${base}/storage/v1/object/public/business-logos/${path}` : null
}

export function publicWidgetPayload(widget: {
  heading: string
  button_label: string
  accent: string
  show_service_details: boolean
  show_branding: boolean
  public_installation_id: string
  config?: unknown
} | null) {
  if (!widget) return null
  const config = normalizeWidgetConfig(widget.config, widget)
  return {
    heading: config.heading,
    button_label: config.buttonLabel,
    accent: config.accent,
    show_service_details: config.showServiceDetails,
    show_branding: config.showBranding,
    installation_id: widget.public_installation_id,
    config: {
      ...config,
      coverImageUrl: publicMediaUrl(config.coverImagePath),
      thankYouImageUrl: publicMediaUrl(config.thankYouImagePath),
    },
  }
}

export async function resolveBusiness(slug: string, options?: { requirePublished?: boolean }) {
  const admin = createAdminClient()
  const { data } = await admin.from('workspaces').select('*').eq('slug', slug).eq('active', true).maybeSingle()
  if (!data) throw new DaymarkError('not_found', 'This booking page is not available.')
  if (options?.requirePublished) {
    const { data: widget } = await admin.from('widget_settings').select('published, heading, button_label, accent, show_service_details, show_branding, public_installation_id, allowed_origins').eq('workspace_id', data.id).maybeSingle()
    if (!widget?.published) throw new DaymarkError('not_found', 'This booking page is not available.')
    return { ...data, widget }
  }
  return data
}

export async function listPublicServices(slug: string, channel: Channel, transport?: string | null) {
  const business = await resolveBusiness(slug, { requirePublished: channel !== 'staff' })
  if (channel === 'ai' || channel === 'unknown') await assertAiChannel(business.id, transport, channel)
  const admin = createAdminClient()
  const { data } = await admin.from('services').select('*').eq('workspace_id', business.id).eq('active', true).is('archived_at', null)
  const { data: widget } = await admin.from('widget_settings').select('*').eq('workspace_id', business.id).maybeSingle()
  const services = (data ?? []).filter(service => channel === 'website' ? service.channel_website : channel === 'ai' || channel === 'unknown' ? serviceAllowedForAi(service, aiChannelFromTransport(transport)) : service.channel_staff)
  return {
    business: { slug: business.slug, name: business.name, timezone: business.timezone, time_format: business.time_format === '12 hours' ? '12 hours' : '24 hours', location: business.location, kind: business.kind, logo_url: publicLogoUrl(business.logo_path) },
    widget: publicWidgetPayload(widget),
    services: services.map(service => ({
      id: service.id,
      name: service.name,
      duration_minutes: service.duration_minutes,
      description: service.description,
      location: service.location,
      meeting_type: service.meeting_type,
      colour: service.colour,
    })),
  }
}

export function channelFromTransport(transport: string, requested?: string | null, verifiedClient?: boolean): Channel {
  if (transport === 'dashboard') return 'staff'
  if (transport === 'mcp' || transport === 'webmcp') return 'ai'
  if (transport === 'widget' || transport === 'hosted') return 'website'
  if (verifiedClient) return 'ai'
  if (transport === 'rest' || requested === 'ai') return 'unknown'
  return 'website'
}
