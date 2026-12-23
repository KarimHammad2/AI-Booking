import { requireUser, listMemberships } from '@/lib/server/auth'
import { loadWorkspaceData } from '@/lib/server/workspace'
import { fail, json, requestId } from '@/lib/server/http'
import { createAdminClient } from '@/lib/supabase/admin'
import { DaymarkError } from '@/lib/server/errors'

export async function GET(request: Request) {
  const id = requestId(request)
  try {
    const { userId, email } = await requireUser()
    const memberships = await listMemberships(userId)
    if (memberships.length === 0) return json({ needsOnboarding: true, owner: { name: '', email, role: 'Workspace owner', language: 'English (UK)' }, workspaces: [] }, 200, id)
    const url = new URL(request.url)
    const requested = url.searchParams.get('workspace')
    const selected = memberships.find(item => item.workspace_id === requested) ?? memberships[0]
    const admin = createAdminClient()
    const { data: profile } = await admin.from('profiles').select('full_name, display_language').eq('id', userId).maybeSingle()
    const workspaces = await Promise.all(memberships.map(item => loadWorkspaceData(item.workspace_id)))
    const workspace = workspaces.find(item => item.id === selected.workspace_id) ?? workspaces[0]
    return json({
      needsOnboarding: false,
      owner: { name: profile?.full_name || email, email, role: selected.role === 'owner' ? 'Workspace owner' : 'Staff', language: profile?.display_language || 'English (UK)' },
      workspaces,
      workspaceId: workspace.id,
    }, 200, id)
  } catch (error) {
    if (error instanceof DaymarkError) return fail(error, id)
    return fail(error, id)
  }
}
