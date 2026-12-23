import { createAdminClient } from '@/lib/supabase/admin'
import { decryptSecret, encryptSecret } from '@/lib/server/crypto'

export type StoredTokens = {
  access_token: string
  refresh_token?: string
  expiry?: number
  expires_in?: number
  token_type?: string
}

export async function storeCredentials(connectionId: string, workspaceId: string, tokens: StoredTokens) {
  const admin = createAdminClient()
  const expiry = tokens.expiry ?? (typeof tokens.expires_in === 'number' ? Date.now() + tokens.expires_in * 1000 : null)
  const { error } = await admin.rpc('daymark_store_credentials', {
    p_connection_id: connectionId,
    p_workspace_id: workspaceId,
    p_ciphertext: encryptSecret(JSON.stringify({ ...tokens, expiry: expiry ?? undefined })),
    p_expires_at: expiry ? new Date(expiry).toISOString() : new Date(Date.now() + 3600_000).toISOString(),
  })
  if (error) throw new Error('Could not store provider credentials.')
}

export async function readCredentials(connectionId: string): Promise<StoredTokens | null> {
  const admin = createAdminClient()
  const { data, error } = await admin.rpc('daymark_read_credentials', { p_connection_id: connectionId })
  if (error) throw new Error('Could not read provider credentials.')
  const row = Array.isArray(data) ? data[0] : data
  if (!row?.ciphertext) return null
  return JSON.parse(decryptSecret(row.ciphertext)) as StoredTokens
}

export async function deleteCredentials(connectionId: string) {
  const admin = createAdminClient()
  const { error } = await admin.rpc('daymark_delete_credentials', { p_connection_id: connectionId })
  if (error) throw new Error('Could not remove provider credentials.')
}

export function googleApiBase() {
  return process.env.DAYMARK_GOOGLE_API_BASE || 'https://www.googleapis.com'
}

export function googleOAuthBase() {
  return process.env.DAYMARK_GOOGLE_OAUTH_BASE || 'https://oauth2.googleapis.com'
}

export function ghlApiBase() {
  return process.env.DAYMARK_GHL_API_BASE || 'https://services.leadconnectorhq.com'
}

export function ghlOAuthBase() {
  return process.env.DAYMARK_GHL_OAUTH_BASE || 'https://marketplace.gohighlevel.com'
}
