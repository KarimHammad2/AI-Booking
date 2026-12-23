import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { DaymarkError } from '@/lib/server/errors'

export async function isSignedIn() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) return false
  try {
    const supabase = await createClient()
    const { data, error } = await supabase.auth.getClaims()
    const userId = data?.claims?.sub
    if (error || !userId || typeof userId !== 'string') return false
    const { data: userData, error: userError } = await supabase.auth.getUser()
    return !userError && Boolean(userData.user) && userData.user.id === userId
  } catch {
    return false
  }
}

export async function requireUser() {
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getClaims()
  const userId = data?.claims?.sub
  if (error || !userId || typeof userId !== 'string') {
    throw new DaymarkError('unauthenticated', 'Sign in to continue.')
  }
  const { data: userData, error: userError } = await supabase.auth.getUser()
  if (userError || !userData.user || userData.user.id !== userId) {
    await supabase.auth.signOut()
    throw new DaymarkError('unauthenticated', 'Sign in to continue.')
  }
  return { supabase, userId, email: userData.user.email ?? (typeof data.claims.email === 'string' ? data.claims.email : '') }
}

export async function requireMembership(workspaceId: string, role?: 'owner' | 'staff') {
  const { userId, email } = await requireUser()
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('memberships')
    .select('role, revoked_at, workspace_id')
    .eq('workspace_id', workspaceId)
    .eq('user_id', userId)
    .maybeSingle()
  if (error || !data || data.revoked_at) throw new DaymarkError('forbidden', 'You do not have access to this business.')
  if (role === 'owner' && data.role !== 'owner') throw new DaymarkError('forbidden', 'Only an owner can do that.')
  return { userId, email, role: data.role, workspaceId }
}

export async function listMemberships(userId: string) {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('memberships')
    .select('workspace_id, role, workspaces!inner(id, slug, name, city, kind, timezone, active)')
    .eq('user_id', userId)
    .is('revoked_at', null)
  if (error) throw new DaymarkError('validation_error', 'Could not load businesses.')
  return data ?? []
}

export function safeNextPath(value: string | null) {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return '/dashboard'
  return value
}
