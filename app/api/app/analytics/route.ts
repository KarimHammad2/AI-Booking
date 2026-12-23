import { requireMembership } from '@/lib/server/auth'
import { csvEscape, ensureInstallation, loadReport } from '@/lib/server/analytics'
import { fail, json, requestId } from '@/lib/server/http'
import { DaymarkError } from '@/lib/server/errors'
import { createAdminClient } from '@/lib/supabase/admin'
import { zonedLocalToUtc, formatInZone, addDays } from '@/lib/server/time'

function periodBounds(timezone: string, range: string, from?: string | null, to?: string | null) {
  const today = formatInZone(new Date(), timezone).date
  if (range === 'custom' && from && to) {
    const start = zonedLocalToUtc(from, '00:00', timezone)
    const end = zonedLocalToUtc(addDays(to, 1), '00:00', timezone)
    if (!start || !end) throw new DaymarkError('validation_error', 'Choose a valid date range.')
    return { from: start.toISOString(), to: end.toISOString(), days: Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000)) }
  }
  const days = range === 'today' ? 1 : Number(range) || 30
  const startDate = addDays(today, 1 - days)
  const start = zonedLocalToUtc(startDate, '00:00', timezone)!
  const end = zonedLocalToUtc(addDays(today, 1), '00:00', timezone)!
  return { from: start.toISOString(), to: end.toISOString(), days }
}

export async function GET(request: Request) {
  const id = requestId(request)
  try {
    const url = new URL(request.url)
    const workspaceId = url.searchParams.get('workspaceId') ?? ''
    const membership = await requireMembership(workspaceId)
    const admin = createAdminClient()
    const { data: member } = await admin.from('memberships').select('can_view_reports, role').eq('workspace_id', workspaceId).eq('user_id', membership.userId).maybeSingle()
    if (member?.role !== 'owner' && member?.can_view_reports === false) throw new DaymarkError('forbidden', 'You do not have access to reports.')
    const { data: workspace } = await admin.from('workspaces').select('timezone').eq('id', workspaceId).single()
    const bounds = periodBounds(workspace!.timezone, url.searchParams.get('range') ?? '30', url.searchParams.get('from'), url.searchParams.get('to'))
    const previousFrom = new Date(new Date(bounds.from).getTime() - bounds.days * 86400000).toISOString()
    const installation = await ensureInstallation(workspaceId)
    const environment = url.searchParams.get('environment') === 'test' ? 'test' : 'live'
    const current = await loadReport(workspaceId, bounds.from, bounds.to, environment)
    const previous = await loadReport(workspaceId, previousFrom, bounds.from, environment)
    if (url.searchParams.get('export') === 'csv') {
      const report = current as Record<string, unknown>
      const rows = Object.entries(report).filter(([, value]) => typeof value === 'number' || typeof value === 'string')
      const csv = ['metric,value', ...rows.map(([key, value]) => `${csvEscape(key)},${csvEscape(String(value))}`)].join('\n')
      return new Response(csv, { status: 200, headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="daymark-analytics.csv"', 'x-request-id': id } })
    }
    return json({
      current,
      previous,
      period: bounds,
      timezone: workspace!.timezone,
      installation: {
        publicId: installation.public_id,
        lastEventAt: installation.last_event_at,
        lastWidgetAt: installation.last_widget_at,
        lastHostAt: installation.last_host_at,
        coverageStartedAt: installation.coverage_started_at,
        observedDomains: installation.observed_domains,
        rejectedBatches: installation.rejected_batches,
        droppedEvents: installation.dropped_events,
        coverage: installation.last_host_at ? 'Site tracking detected' : installation.last_widget_at ? 'Widget only' : installation.last_event_at ? 'Booking pages only' : 'Not installed',
      },
      updatedAt: new Date().toISOString(),
    }, 200, id)
  } catch (error) {
    return fail(error, id)
  }
}
