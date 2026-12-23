import { createAdminClient } from '@/lib/supabase/admin'
import { hashToken, randomToken } from '@/lib/server/crypto'
import { DaymarkError } from '@/lib/server/errors'
import { appOrigin } from '@/lib/server/http'

export async function issueWidgetSession(workspaceId: string, origin: string | null) {
  const admin = createAdminClient()
  const token = randomToken()
  const { error } = await admin.from('widget_sessions').insert({
    workspace_id: workspaceId,
    token_hash: hashToken(token),
    origin,
    expires_at: new Date(Date.now() + 2 * 60 * 60_000).toISOString(),
  })
  if (error) throw new DaymarkError('validation_error', 'Could not start a booking session.')
  return token
}

export async function requireWidgetSession(workspaceId: string, token: string | null, request: Request) {
  if (!token) throw new DaymarkError('approval_required', 'A booking session is required.')
  const admin = createAdminClient()
  const { data } = await admin.from('widget_sessions').select('*').eq('token_hash', hashToken(token)).eq('workspace_id', workspaceId).maybeSingle()
  if (!data || new Date(data.expires_at) <= new Date()) throw new DaymarkError('approval_required', 'This booking session has expired.')
  const origin = request.headers.get('origin')
  const allowed = new URL(appOrigin()).origin
  if (origin && origin !== allowed && data.origin && origin !== data.origin && !origin.startsWith('http://localhost') && !origin.startsWith('http://127.0.0.1')) {
    throw new DaymarkError('forbidden', 'This booking session origin is not allowed.')
  }
  return data
}

export async function issueApprovalNonce(intentId: string) {
  const admin = createAdminClient()
  const nonce = randomToken()
  await admin.from('booking_intents').update({
    approval_nonce_hash: hashToken(nonce),
    approval_nonce_expires_at: new Date(Date.now() + 15 * 60_000).toISOString(),
  }).eq('id', intentId)
  return nonce
}

export async function consumeApprovalNonce(intentId: string, nonce: string | null) {
  if (!nonce) throw new DaymarkError('approval_required', 'Confirm this booking on the review page.')
  const admin = createAdminClient()
  const { data } = await admin.from('booking_intents').select('approval_nonce_hash, approval_nonce_expires_at').eq('id', intentId).maybeSingle()
  if (!data?.approval_nonce_hash || data.approval_nonce_hash !== hashToken(nonce)) {
    throw new DaymarkError('approval_required', 'Confirm this booking on the review page.')
  }
  if (!data.approval_nonce_expires_at || new Date(data.approval_nonce_expires_at) <= new Date()) {
    throw new DaymarkError('intent_expired', 'This booking review has expired.')
  }
  await admin.from('booking_intents').update({ approval_nonce_hash: null, approval_nonce_expires_at: null }).eq('id', intentId)
}
