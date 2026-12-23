import { createHash, randomBytes } from 'node:crypto'
import { requireMembership } from '@/lib/server/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { DaymarkError } from '@/lib/server/errors'
import { randomToken } from '@/lib/server/crypto'
import { appOrigin } from '@/lib/server/http'
import { ensureDaymarkCalendar, googleConfigured } from '@/lib/server/google'
import { ghlConfigured } from '@/lib/server/gohighlevel'
import { deleteCredentials, ghlApiBase, ghlOAuthBase, googleOAuthBase, storeCredentials, type StoredTokens } from '@/lib/server/credentials'

function pkce() {
  const verifier = randomBytes(32).toString('base64url')
  const challenge = createHash('sha256').update(verifier).digest('base64url')
  return { verifier, challenge }
}

function oauthCallbackPath(provider: 'google' | 'gohighlevel') {
  return provider === 'google' ? '/api/oauth/google/callback' : '/api/oauth/crm/callback'
}

export async function startOAuth(provider: 'google' | 'gohighlevel', workspaceId: string) {
  const membership = await requireMembership(workspaceId, 'owner')
  if (provider === 'google' && !googleConfigured()) throw new DaymarkError('needs_connection', 'Google Calendar is not configured.')
  if (provider === 'gohighlevel' && !ghlConfigured()) throw new DaymarkError('needs_connection', 'GoHighLevel is not configured.')
  const admin = createAdminClient()
  const state = randomToken()
  const { verifier, challenge } = pkce()
  const redirect = `${appOrigin()}${oauthCallbackPath(provider)}`
  await admin.from('oauth_states').insert({
    state,
    workspace_id: workspaceId,
    user_id: membership.userId,
    provider,
    code_verifier: verifier,
    redirect_to: '/dashboard',
    expires_at: new Date(Date.now() + 10 * 60_000).toISOString(),
  })
  if (provider === 'google') {
    const url = new URL('https://accounts.google.com/o/oauth2/v2/auth')
    if (process.env.DAYMARK_GOOGLE_OAUTH_BASE) url.href = `${googleOAuthBase()}/o/oauth2/v2/auth`
    url.searchParams.set('client_id', process.env.GOOGLE_CLIENT_ID || 'test-google-client')
    url.searchParams.set('redirect_uri', redirect)
    url.searchParams.set('response_type', 'code')
    url.searchParams.set('scope', [
      'https://www.googleapis.com/auth/calendar.calendarlist.readonly',
      'https://www.googleapis.com/auth/calendar.freebusy',
      'https://www.googleapis.com/auth/calendar.app.created',
    ].join(' '))
    url.searchParams.set('access_type', 'offline')
    url.searchParams.set('prompt', 'consent')
    url.searchParams.set('state', state)
    url.searchParams.set('code_challenge', challenge)
    url.searchParams.set('code_challenge_method', 'S256')
    return url.toString()
  }
  const url = new URL(`${ghlOAuthBase()}/oauth/chooselocation`)
  url.searchParams.set('response_type', 'code')
  url.searchParams.set('client_id', process.env.GHL_CLIENT_ID || 'test-ghl-client')
  url.searchParams.set('redirect_uri', redirect)
  url.searchParams.set('scope', 'calendars.readonly calendars.write contacts.readonly contacts.write')
  url.searchParams.set('state', state)
  return url.toString()
}

export async function finishOAuth(provider: 'google' | 'gohighlevel', code: string, state: string) {
  const admin = createAdminClient()
  const { data: stored } = await admin.from('oauth_states').select('*').eq('state', state).maybeSingle()
  if (!stored || stored.consumed_at || stored.provider !== provider || new Date(stored.expires_at) <= new Date()) {
    throw new DaymarkError('forbidden', 'This connection request is not valid.')
  }
  await requireMembership(stored.workspace_id, 'owner')
  await admin.from('oauth_states').update({ consumed_at: new Date().toISOString() }).eq('state', state)
  const redirect = `${appOrigin()}${oauthCallbackPath(provider)}`
  const tokenUrl = provider === 'google' ? `${googleOAuthBase()}/token` : `${ghlApiBase()}/oauth/token`
  const body = new URLSearchParams({
    client_id: provider === 'google' ? (process.env.GOOGLE_CLIENT_ID || 'test-google-client') : (process.env.GHL_CLIENT_ID || 'test-ghl-client'),
    client_secret: provider === 'google' ? (process.env.GOOGLE_CLIENT_SECRET || 'test-google-secret') : (process.env.GHL_CLIENT_SECRET || 'test-ghl-secret'),
    code,
    grant_type: 'authorization_code',
    redirect_uri: redirect,
  })
  if (provider === 'google') body.set('code_verifier', stored.code_verifier)
  const response = await fetch(tokenUrl, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body })
  if (!response.ok) throw new DaymarkError('needs_connection', 'The provider did not complete the connection.')
  const tokens = await response.json() as StoredTokens
  const { data: connection } = await admin.from('connections').upsert({
    workspace_id: stored.workspace_id,
    provider,
    status: 'connected',
    account_label: provider === 'google' ? 'Google Calendar' : 'GoHighLevel',
    last_error: null,
  }, { onConflict: 'workspace_id,provider' }).select('id').single()
  if (!connection) throw new DaymarkError('validation_error', 'Could not store the connection.')
  await storeCredentials(connection.id, stored.workspace_id, {
    ...tokens,
    expiry: Date.now() + (tokens.expires_in ?? 3600) * 1000,
  })
  if (provider === 'google') await ensureDaymarkCalendar(stored.workspace_id)
  return stored.workspace_id
}

export async function disconnectProvider(provider: 'google' | 'gohighlevel', workspaceId: string) {
  await requireMembership(workspaceId, 'owner')
  const admin = createAdminClient()
  const { data: connection } = await admin.from('connections').select('id').eq('workspace_id', workspaceId).eq('provider', provider).maybeSingle()
  if (connection) {
    await deleteCredentials(connection.id)
    await admin.from('connections').update({
      status: 'disconnected',
      last_error: null,
      ghl_calendar_id: provider === 'gohighlevel' ? null : undefined,
      ghl_location_id: provider === 'gohighlevel' ? null : undefined,
    }).eq('id', connection.id)
    const kinds = provider === 'google'
      ? ['calendar_create', 'calendar_update', 'calendar_cancel']
      : ['crm_sync_booking', 'crm_cancel', 'crm_enquiry']
    await admin.from('outbox_jobs').update({ status: 'cancelled' }).eq('workspace_id', workspaceId).in('kind', kinds).in('status', ['queued', 'failed', 'leased'])
  }
}

export async function saveProviderSelection(workspaceId: string, input: {
  provider: 'google' | 'gohighlevel'
  conflictCalendarIds?: string[]
  ghlLocationId?: string
  ghlLocationName?: string
  ghlCalendarId?: string
  ghlCalendarName?: string
}) {
  await requireMembership(workspaceId, 'owner')
  const admin = createAdminClient()
  const patch = input.provider === 'google'
    ? { conflict_calendar_ids: input.conflictCalendarIds?.length ? input.conflictCalendarIds : ['primary'] }
    : {
        ghl_location_id: input.ghlLocationId ?? null,
        ghl_location_name: input.ghlLocationName ?? null,
        ghl_calendar_id: input.ghlCalendarId ?? null,
        ghl_calendar_name: input.ghlCalendarName ?? null,
      }
  const { error } = await admin.from('connections').update(patch).eq('workspace_id', workspaceId).eq('provider', input.provider)
  if (error) throw new DaymarkError('validation_error', 'Could not save this calendar selection.')
}
