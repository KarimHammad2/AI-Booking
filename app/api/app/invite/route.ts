import { requireUser } from '@/lib/server/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import { fail, json, requestId } from '@/lib/server/http'
import { DaymarkError } from '@/lib/server/errors'
import { hashToken } from '@/lib/server/crypto'

export async function POST(request: Request) {
  const id = requestId(request)
  try {
    const { userId, email } = await requireUser()
    const body = await request.json() as { token?: string }
    if (!body.token) throw new DaymarkError('validation_error', 'Invitation token is required.')
    const admin = createAdminClient()
    const { data: invite } = await admin.from('invitations').select('*').eq('token_hash', hashToken(body.token)).maybeSingle()
    if (!invite || invite.revoked_at || invite.accepted_at || new Date(invite.expires_at) <= new Date()) {
      throw new DaymarkError('not_found', 'This invitation is not valid.')
    }
    if (invite.email !== email.trim().toLowerCase()) {
      throw new DaymarkError('forbidden', 'Sign in with the invited email address.')
    }
    await admin.from('memberships').upsert({
      workspace_id: invite.workspace_id,
      user_id: userId,
      role: invite.role,
      revoked_at: null,
    }, { onConflict: 'workspace_id,user_id' })
    await admin.from('invitations').update({ accepted_at: new Date().toISOString() }).eq('id', invite.id)
    return json({ workspaceId: invite.workspace_id }, 200, id)
  } catch (error) {
    return fail(error, id)
  }
}
