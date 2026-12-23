import { createAdminClient } from '@/lib/supabase/admin'
import { DaymarkError } from '@/lib/server/errors'
import { formatInZone } from '@/lib/server/time'
import type { AvailabilitySettings, Booking, BusinessProfile, DaymarkService, Lead, SyncEvent, WidgetSettings, WorkspaceData } from '@/lib/daymark-types'
import { normalizeWidgetConfig, publicMediaUrl, type WidgetAnswer } from '@/lib/widget-config'

function slugify(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') || 'business'
}

export async function uniqueSlug(name: string) {
  const admin = createAdminClient()
  const base = slugify(name)
  for (let i = 0; i < 20; i += 1) {
    const slug = i === 0 ? base : `${base}-${i + 1}`
    if (slug === 'willow-nursery') continue
    const { data } = await admin.from('workspaces').select('id').eq('slug', slug).maybeSingle()
    if (!data) return slug
  }
  return `${base}-${crypto.randomUUID().slice(0, 8)}`
}

export async function createWorkspace(userId: string, input: {
  name: string
  location: string
  serviceName: string
  duration: number
  meetingType: 'In person' | 'By phone'
  daysOpen: boolean[]
  openingTime: string
  closingTime: string
  contactEmail?: string
}) {
  const admin = createAdminClient()
  const slug = await uniqueSlug(input.name)
  const { data, error } = await admin.rpc('daymark_create_workspace', {
    p_user_id: userId,
    p_name: input.name,
    p_location: input.location,
    p_slug: slug,
    p_service_name: input.serviceName,
    p_duration: input.duration,
    p_meeting_type: input.meetingType,
    p_days_open: input.daysOpen,
    p_opening: input.openingTime,
    p_closing: input.closingTime,
  })
  if (error || !data) throw new DaymarkError('validation_error', error?.message.includes('slug') ? 'That booking link is already used.' : 'Could not create this business.')
  if (input.contactEmail) {
    await admin.from('workspaces').update({ contact_email: input.contactEmail }).eq('id', data)
  }
  return data as string
}

function publicLogoUrl(path: string | null) {
  if (!path) return null
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL
  return base ? `${base}/storage/v1/object/public/business-logos/${path}` : null
}

function source(value: string): Booking['source'] {
  return value === 'AI agent' || value === 'Manual' || value === 'Unknown' ? value : 'Website'
}

function bookingStatus(value: string): Booking['status'] {
  if (value === 'cancelled') return 'Cancelled'
  if (value === 'pending_calendar' || value === 'processing') return 'Pending'
  if (value === 'completed') return 'Completed'
  if (value === 'no_show') return 'No-show'
  return 'Confirmed'
}

async function loadAll<T>(query: { range: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }> }) {
  const rows: T[] = []
  for (let from = 0; from < 20_000; from += 1000) {
    const { data, error } = await query.range(from, from + 999)
    if (error) throw new Error('Could not load this business.')
    rows.push(...(data ?? []))
    if (!data || data.length < 1000) break
  }
  return rows
}

export async function loadWorkspaceData(workspaceId: string): Promise<WorkspaceData> {
  const admin = createAdminClient()
  const [
    { data: workspace },
    { data: services },
    bookings,
    leads,
    { data: settings },
    { data: hours },
    { data: breaks },
    { data: overrides },
    { data: widget },
    { data: connections },
    { data: activity },
  ] = await Promise.all([
    admin.from('workspaces').select('*').eq('id', workspaceId).single(),
    admin.from('services').select('*').eq('workspace_id', workspaceId).is('archived_at', null).order('created_at'),
    loadAll(admin.from('bookings').select('*').eq('workspace_id', workspaceId).order('starts_at')),
    loadAll(admin.from('leads').select('*').eq('workspace_id', workspaceId).order('created_at', { ascending: false })),
    admin.from('schedule_settings').select('*').eq('workspace_id', workspaceId).single(),
    admin.from('weekly_hours').select('*').eq('workspace_id', workspaceId),
    admin.from('weekly_breaks').select('*').eq('workspace_id', workspaceId),
    admin.from('date_overrides').select('*').eq('workspace_id', workspaceId).order('on_date'),
    admin.from('widget_settings').select('*').eq('workspace_id', workspaceId).single(),
    admin.from('connections').select('*').eq('workspace_id', workspaceId),
    admin.from('activity_log').select('*').eq('workspace_id', workspaceId).order('created_at', { ascending: false }).limit(50),
  ])
  if (!workspace || !settings || !widget) throw new DaymarkError('not_found', 'Business not found.')

  const daysOpen = [false, false, false, false, false, false, false]
  const dayHours = Array.from({ length: 7 }, () => ({ start: '09:00', end: '17:00' }))
  const firstHour = hours?.[0]
  for (const hour of hours ?? []) {
    daysOpen[hour.weekday] = true
    dayHours[hour.weekday] = { start: String(hour.start_local).slice(0, 5), end: String(hour.end_local).slice(0, 5) }
  }
  const lunch = (breaks ?? [])[0]
  const google = connections?.find(item => item.provider === 'google')
  const ghl = connections?.find(item => item.provider === 'gohighlevel')

  const mappedServices: DaymarkService[] = (services ?? []).map(service => ({
    id: service.id,
    name: service.name,
    duration: service.duration_minutes,
    location: service.location,
    description: service.description,
    meetingType: service.meeting_type,
    colour: service.colour,
    active: service.active,
    channels: { website: service.channel_website, ai: service.channel_ai, staff: service.channel_staff },
  }))

  const mappedBookings: Booking[] = (bookings ?? []).map(booking => ({
    id: booking.id,
    name: booking.contact_name,
    email: booking.contact_email,
    phone: booking.contact_phone,
    service: booking.service_name,
    date: booking.local_date,
    time: String(booking.local_time).slice(0, 5),
    duration: booking.duration_minutes,
    source: source(booking.source),
    status: bookingStatus(booking.status),
    location: booking.location,
    calendarSynced: booking.calendar_state === 'synced',
    crmSynced: booking.crm_state === 'synced',
    calendarState: booking.calendar_state,
    crmState: booking.crm_state,
    createdAt: booking.created_at,
    note: booking.note ?? undefined,
    answers: Array.isArray(booking.answers) ? booking.answers as WidgetAnswer[] : [],
  }))

  const mappedLeads: Lead[] = (leads ?? []).map(lead => ({
    id: lead.id,
    name: lead.name,
    email: lead.email,
    phone: lead.phone,
    created: lead.created_at.slice(0, 10),
    lastActivity: formatInZone(new Date(lead.last_activity_at), workspace.timezone).time,
    source: source(lead.first_source),
    status: lead.stage,
    service: lead.service_interest ?? undefined,
    enquiry: lead.enquiry ?? undefined,
    note: lead.note ?? undefined,
    crmSynced: lead.crm_state === 'synced' || (bookings ?? []).some(booking => booking.contact_email.trim().toLowerCase() === lead.email.trim().toLowerCase() && booking.crm_state === 'synced'),
  }))

  const availability: AvailabilitySettings = {
    daysOpen,
    openingTime: firstHour ? String(firstHour.start_local).slice(0, 5) : '09:00',
    closingTime: firstHour ? String(firstHour.end_local).slice(0, 5) : '17:00',
    dayHours,
    lunchEnabled: Boolean(lunch),
    lunchStart: lunch ? String(lunch.start_local).slice(0, 5) : '12:00',
    lunchEnd: lunch ? String(lunch.end_local).slice(0, 5) : '13:00',
    bufferMinutes: settings.buffer_minutes,
    minimumNoticeMinutes: settings.notice_minutes,
    bookingWindowDays: settings.horizon_days,
    avoidCalendarConflicts: settings.avoid_calendar_conflicts,
    calendarBusy: [],
    dateOverrides: (overrides ?? []).map(item => ({
      date: item.on_date,
      kind: item.kind,
      start: item.start_local ? String(item.start_local).slice(0, 5) : undefined,
      end: item.end_local ? String(item.end_local).slice(0, 5) : undefined,
      note: item.note,
    })),
  }

  const config = normalizeWidgetConfig(widget.config, widget)
  const widgetSettings: WidgetSettings = {
    businessName: workspace.name,
    heading: config.heading,
    buttonText: config.buttonLabel,
    accent: config.accent,
    showServiceDetails: config.showServiceDetails,
    showDaymarkBranding: config.showBranding,
    installationId: widget.public_installation_id,
    published: widget.published,
    config: {
      ...config,
      coverImageUrl: publicMediaUrl(config.coverImagePath),
      thankYouImageUrl: publicMediaUrl(config.thankYouImagePath),
    },
    lastSeenAt: widget.last_seen_at,
    lastSeenOrigin: widget.last_seen_origin,
  }

  const profile: BusinessProfile = {
    name: workspace.name,
    location: workspace.location,
    email: workspace.contact_email,
    phone: workspace.contact_phone,
    timezone: workspace.timezone,
    timeFormat: workspace.time_format as BusinessProfile['timeFormat'],
  }

  const syncHistory: SyncEvent[] = (activity ?? []).map(item => ({
    id: item.id,
    event: item.detail || item.kind,
    integration: item.kind.includes('crm') ? 'GoHighLevel' : 'Google Calendar',
    time: formatInZone(new Date(item.created_at), workspace.timezone).time,
    status: item.outcome === 'ok' ? 'Synced' : 'Retry needed',
  }))

  return {
    id: workspace.id,
    slug: workspace.slug,
    name: workspace.name,
    city: workspace.city,
    kind: workspace.kind === 'nursery' ? 'nursery' : 'studio',
    logoUrl: publicLogoUrl(workspace.logo_path),
    profile,
    services: mappedServices,
    bookings: mappedBookings,
    leads: mappedLeads,
    availability,
    widget: widgetSettings,
    calendar: { connected: google?.status === 'connected', lastSync: google?.status === 'connected' ? (google.last_sync_at ? formatInZone(new Date(google.last_sync_at), workspace.timezone).time : 'Not synced yet') : 'Not connected' },
    crm: { connected: ghl?.status === 'connected', lastSync: ghl?.status === 'connected' ? (ghl.last_sync_at ? formatInZone(new Date(ghl.last_sync_at), workspace.timezone).time : 'Not synced yet') : 'Not connected' },
    syncHistory,
    agentLogs: [],
  }
}
