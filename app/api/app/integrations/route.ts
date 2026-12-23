import { requireMembership } from '@/lib/server/auth'
import { ensureDaymarkCalendar, listGoogleCalendars, refreshGoogle } from '@/lib/server/google'
import { listGhlCalendars, ghlCredentials } from '@/lib/server/gohighlevel'
import { saveProviderSelection } from '@/lib/server/oauth'
import { assertSameOrigin, fail, json, requestId } from '@/lib/server/http'
import { DaymarkError } from '@/lib/server/errors'
import { loadWorkspaceData } from '@/lib/server/workspace'

export async function GET(request: Request) {
  const id = requestId(request)
  try {
    const url = new URL(request.url)
    const workspaceId = url.searchParams.get('workspaceId') ?? ''
    await requireMembership(workspaceId, 'owner')
    const provider = url.searchParams.get('provider')
    if (provider === 'google') {
      const current = await refreshGoogle(workspaceId)
      if (!current) return json({ calendars: [], connected: false, writeCalendar: null, conflictCalendarIds: [] }, 200, id)
      let writeCalendar = null
      try {
        writeCalendar = await ensureDaymarkCalendar(workspaceId)
      } catch {
        writeCalendar = null
      }
      const refreshed = await refreshGoogle(workspaceId)
      return json({
        calendars: await listGoogleCalendars(workspaceId),
        connected: true,
        writeCalendar,
        conflictCalendarIds: refreshed?.connection.conflict_calendar_ids?.length ? refreshed.connection.conflict_calendar_ids : ['primary'],
      }, 200, id)
    }
    if (provider === 'gohighlevel') {
      const current = await ghlCredentials(workspaceId)
      return json({ calendars: current ? await listGhlCalendars(workspaceId) : [], locationId: current?.connection.ghl_location_id ?? null, connected: Boolean(current) }, 200, id)
    }
    throw new DaymarkError('validation_error', 'Choose a provider.')
  } catch (error) {
    return fail(error, id)
  }
}

export async function POST(request: Request) {
  const id = requestId(request)
  try {
    assertSameOrigin(request)
    const body = await request.json() as Record<string, unknown>
    const workspaceId = String(body.workspaceId ?? '')
    await requireMembership(workspaceId, 'owner')
    if (body.provider !== 'google' && body.provider !== 'gohighlevel') throw new DaymarkError('validation_error', 'Choose a provider.')
    await saveProviderSelection(workspaceId, {
      provider: body.provider,
      conflictCalendarIds: Array.isArray(body.conflictCalendarIds) ? body.conflictCalendarIds.map(value => String(value)) : undefined,
      ghlLocationId: typeof body.ghlLocationId === 'string' ? body.ghlLocationId : undefined,
      ghlLocationName: typeof body.ghlLocationName === 'string' ? body.ghlLocationName : undefined,
      ghlCalendarId: typeof body.ghlCalendarId === 'string' ? body.ghlCalendarId : undefined,
      ghlCalendarName: typeof body.ghlCalendarName === 'string' ? body.ghlCalendarName : undefined,
    })
    return json({ workspace: await loadWorkspaceData(workspaceId) }, 200, id)
  } catch (error) {
    return fail(error, id)
  }
}
