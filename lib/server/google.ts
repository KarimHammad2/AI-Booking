import { createAdminClient } from '@/lib/supabase/admin'
import { DaymarkError } from '@/lib/server/errors'
import { googleApiBase, googleOAuthBase, readCredentials, storeCredentials, type StoredTokens } from '@/lib/server/credentials'

export type BusyResult =
  | { status: 'ok'; intervals: Array<{ start: Date; end: Date }> }
  | { status: 'unknown'; reason: string }
  | { status: 'not_required' }

export function googleConfigured() {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) || Boolean(process.env.DAYMARK_GOOGLE_API_BASE)
}

async function connectionFor(workspaceId: string) {
  const admin = createAdminClient()
  const { data: connection } = await admin.from('connections').select('*').eq('workspace_id', workspaceId).eq('provider', 'google').maybeSingle()
  if (!connection || connection.status !== 'connected') return null
  const tokens = await readCredentials(connection.id)
  if (!tokens) return null
  return { connection, tokens }
}

export async function refreshGoogle(workspaceId: string) {
  const current = await connectionFor(workspaceId)
  if (!current) return null
  if (!current.tokens.refresh_token || !googleConfigured()) return current
  if (current.tokens.expiry && current.tokens.expiry > Date.now() + 60_000) return current
  const response = await fetch(`${googleOAuthBase()}/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID || 'test-google-client',
      client_secret: process.env.GOOGLE_CLIENT_SECRET || 'test-google-secret',
      refresh_token: current.tokens.refresh_token,
      grant_type: 'refresh_token',
    }),
  })
  if (!response.ok) {
    const admin = createAdminClient()
    await admin.from('connections').update({ status: 'revoked', last_error: 'Google permission was revoked.' }).eq('id', current.connection.id)
    return null
  }
  const next = await response.json() as StoredTokens
  const tokens: StoredTokens = {
    ...current.tokens,
    ...next,
    refresh_token: next.refresh_token || current.tokens.refresh_token,
    expiry: Date.now() + (next.expires_in ?? 3600) * 1000,
  }
  await storeCredentials(current.connection.id, workspaceId, tokens)
  return { connection: current.connection, tokens }
}

export async function getGoogleBusy(workspaceId: string, start: Date, end: Date): Promise<BusyResult> {
  const admin = createAdminClient()
  const { data: settings } = await admin.from('schedule_settings').select('avoid_calendar_conflicts').eq('workspace_id', workspaceId).maybeSingle()
  if (!settings?.avoid_calendar_conflicts) return { status: 'not_required' }
  const { data: connection } = await admin.from('connections').select('*').eq('workspace_id', workspaceId).eq('provider', 'google').maybeSingle()
  if (!connection || connection.status !== 'connected') return { status: 'not_required' }
  let writeCalendar: { id: string; name: string } | null = null
  try {
    writeCalendar = await ensureDaymarkCalendar(workspaceId)
  } catch {
    return { status: 'unknown', reason: 'calendar_not_selected' }
  }
  if (!writeCalendar) return { status: 'unknown', reason: 'calendar_not_selected' }
  const current = await refreshGoogle(workspaceId)
  if (!current) return { status: 'unknown', reason: 'credentials_unavailable' }
  const conflictIds = current.connection.conflict_calendar_ids?.length ? current.connection.conflict_calendar_ids : ['primary']
  const calendars = [...new Set([writeCalendar.id, ...conflictIds])]
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 8000)
  try {
    const response = await fetch(`${googleApiBase()}/calendar/v3/freeBusy`, {
      method: 'POST',
      signal: controller.signal,
      headers: { authorization: `Bearer ${current.tokens.access_token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ timeMin: start.toISOString(), timeMax: end.toISOString(), items: calendars.map(id => ({ id })) }),
    })
    if (!response.ok) return { status: 'unknown', reason: 'provider_error' }
    const body = await response.json() as { calendars?: Record<string, { errors?: unknown[]; busy?: Array<{ start: string; end: string }> }> }
    const intervals: Array<{ start: Date; end: Date }> = []
    for (const id of calendars) {
      const calendar = body.calendars?.[id]
      if (!calendar || calendar.errors?.length) return { status: 'unknown', reason: 'calendar_error' }
      for (const item of calendar.busy ?? []) intervals.push({ start: new Date(item.start), end: new Date(item.end) })
    }
    return { status: 'ok', intervals }
  } catch {
    return { status: 'unknown', reason: 'timeout' }
  } finally {
    clearTimeout(timer)
  }
}

export async function googleRequired(workspaceId: string) {
  const admin = createAdminClient()
  const { data: connection } = await admin.from('connections').select('status').eq('workspace_id', workspaceId).eq('provider', 'google').maybeSingle()
  return connection?.status === 'connected'
}

export async function listGoogleCalendars(workspaceId: string) {
  const current = await refreshGoogle(workspaceId)
  if (!current) return []
  const response = await fetch(`${googleApiBase()}/calendar/v3/users/me/calendarList`, {
    headers: { authorization: `Bearer ${current.tokens.access_token}` },
  })
  if (!response.ok) return []
  const body = await response.json() as { items?: Array<{ id: string; summary?: string; primary?: boolean }> }
  return (body.items ?? []).map(item => ({ id: item.primary ? 'primary' : item.id, name: item.summary || item.id }))
}

export async function ensureDaymarkCalendar(workspaceId: string) {
  const current = await refreshGoogle(workspaceId)
  if (!current) return null
  const admin = createAdminClient()
  if (current.connection.google_calendar_id && current.connection.google_calendar_id !== 'primary') {
    const existing = await fetch(`${googleApiBase()}/calendar/v3/calendars/${encodeURIComponent(current.connection.google_calendar_id)}`, {
      headers: { authorization: `Bearer ${current.tokens.access_token}` },
    })
    if (existing.ok) {
      const body = await existing.json() as { id?: string; summary?: string }
      const id = body.id || current.connection.google_calendar_id
      const name = body.summary || current.connection.google_calendar_summary || 'Daymark'
      if (id !== current.connection.google_calendar_id || name !== current.connection.google_calendar_summary) {
        await admin.from('connections').update({ google_calendar_id: id, google_calendar_summary: name }).eq('id', current.connection.id)
      }
      return { id, name }
    }
  }
  const { data: workspace } = await admin.from('workspaces').select('name, timezone').eq('id', workspaceId).maybeSingle()
  const response = await fetch(`${googleApiBase()}/calendar/v3/calendars`, {
    method: 'POST',
    headers: { authorization: `Bearer ${current.tokens.access_token}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      summary: `Daymark · ${workspace?.name || 'Bookings'}`,
      timeZone: workspace?.timezone || 'Europe/London',
    }),
  })
  if (!response.ok) throw new DaymarkError('needs_connection', 'Daymark could not create its Google calendar.')
  const created = await response.json() as { id?: string; summary?: string }
  if (!created.id) throw new DaymarkError('needs_connection', 'Daymark could not create its Google calendar.')
  const name = created.summary || `Daymark · ${workspace?.name || 'Bookings'}`
  const conflictIds = current.connection.conflict_calendar_ids?.length ? current.connection.conflict_calendar_ids : ['primary']
  await admin.from('connections').update({
    google_calendar_id: created.id,
    google_calendar_summary: name,
    conflict_calendar_ids: conflictIds,
  }).eq('id', current.connection.id)
  return { id: created.id, name }
}

export function googleEventId(bookingId: string) {
  return bookingId.replace(/-/g, '').slice(0, 26)
}
