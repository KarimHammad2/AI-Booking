import { createAdminClient } from '@/lib/supabase/admin'
import { ghlApiBase, readCredentials, storeCredentials, type StoredTokens } from '@/lib/server/credentials'

export function ghlConfigured() {
  return Boolean(process.env.GHL_CLIENT_ID && process.env.GHL_CLIENT_SECRET) || Boolean(process.env.DAYMARK_GHL_API_BASE)
}

export async function ghlCredentials(workspaceId: string) {
  const admin = createAdminClient()
  const { data: connection } = await admin.from('connections').select('*').eq('workspace_id', workspaceId).eq('provider', 'gohighlevel').maybeSingle()
  if (!connection || connection.status !== 'connected') return null
  const tokens = await readCredentials(connection.id)
  if (!tokens) return null
  if (tokens.expiry && tokens.expiry <= Date.now() + 60_000 && tokens.refresh_token) {
    const response = await fetch(`${ghlApiBase()}/oauth/token`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: process.env.GHL_CLIENT_ID || 'test-ghl-client',
        client_secret: process.env.GHL_CLIENT_SECRET || 'test-ghl-secret',
        refresh_token: tokens.refresh_token,
        grant_type: 'refresh_token',
      }),
    })
    if (!response.ok) {
      await admin.from('connections').update({ status: 'revoked', last_error: 'GoHighLevel permission was revoked.' }).eq('id', connection.id)
      return null
    }
    const next = await response.json() as StoredTokens
    const refreshed = { ...tokens, ...next, refresh_token: next.refresh_token || tokens.refresh_token, expiry: Date.now() + (next.expires_in ?? 3600) * 1000 }
    await storeCredentials(connection.id, workspaceId, refreshed)
    return { connection, tokens: refreshed }
  }
  return { connection, tokens }
}

export async function upsertGhlContact(workspaceId: string, input: { name: string; email: string; phone?: string }) {
  const current = await ghlCredentials(workspaceId)
  if (!current?.connection.ghl_location_id) return { status: 'needs_connection' as const }
  const response = await fetch(`${ghlApiBase()}/contacts/upsert`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${current.tokens.access_token}`,
      version: '2021-07-28',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      locationId: current.connection.ghl_location_id,
      name: input.name,
      email: input.email,
      phone: input.phone || undefined,
    }),
  })
  if (!response.ok) return { status: 'error' as const, message: 'GoHighLevel contact sync failed.' }
  const body = await response.json() as { contact?: { id?: string }; id?: string }
  return { status: 'ok' as const, contactId: body.contact?.id ?? body.id ?? '' }
}

export async function createGhlAppointment(workspaceId: string, input: { contactId: string; start: string; end: string; title: string; appointmentId?: string }) {
  const current = await ghlCredentials(workspaceId)
  if (!current?.connection.ghl_calendar_id || !current.connection.ghl_location_id) return { status: 'needs_connection' as const }
  const updating = Boolean(input.appointmentId)
  const response = await fetch(`${ghlApiBase()}/calendars/events/appointments${updating ? `/${input.appointmentId}` : ''}`, {
    method: updating ? 'PUT' : 'POST',
    headers: {
      authorization: `Bearer ${current.tokens.access_token}`,
      version: '2021-07-28',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      calendarId: current.connection.ghl_calendar_id,
      locationId: current.connection.ghl_location_id,
      contactId: input.contactId,
      startTime: input.start,
      endTime: input.end,
      title: input.title,
    }),
  })
  if (!response.ok) return { status: 'error' as const, message: 'GoHighLevel appointment sync failed.' }
  const body = await response.json() as { id?: string }
  return { status: 'ok' as const, appointmentId: body.id ?? input.appointmentId ?? '' }
}

export async function cancelGhlAppointment(workspaceId: string, appointmentId: string) {
  const current = await ghlCredentials(workspaceId)
  if (!current) return { status: 'needs_connection' as const }
  const response = await fetch(`${ghlApiBase()}/calendars/events/${appointmentId}`, {
    method: 'DELETE',
    headers: {
      authorization: `Bearer ${current.tokens.access_token}`,
      version: '2021-07-28',
    },
  })
  if (!response.ok && response.status !== 404) return { status: 'error' as const, message: 'GoHighLevel cancellation failed.' }
  return { status: 'ok' as const }
}

export async function listGhlCalendars(workspaceId: string) {
  const current = await ghlCredentials(workspaceId)
  if (!current?.connection.ghl_location_id) return []
  const response = await fetch(`${ghlApiBase()}/calendars/?locationId=${encodeURIComponent(current.connection.ghl_location_id)}`, {
    headers: { authorization: `Bearer ${current.tokens.access_token}`, version: '2021-07-28' },
  })
  if (!response.ok) return []
  const body = await response.json() as { calendars?: Array<{ id: string; name?: string }> }
  return (body.calendars ?? []).map(item => ({ id: item.id, name: item.name || item.id }))
}
