import { requireMembership } from '@/lib/server/auth'
import { loadWorkspaceData } from '@/lib/server/workspace'
import { createAdminClient } from '@/lib/supabase/admin'
import { assertSameOrigin, fail, json, requestId } from '@/lib/server/http'
import { DaymarkError } from '@/lib/server/errors'

const allowed = new Map([
  ['image/png', 'png'],
  ['image/jpeg', 'jpg'],
  ['image/webp', 'webp'],
])

export async function POST(request: Request) {
  const id = requestId(request)
  try {
    assertSameOrigin(request)
    const form = await request.formData()
    const workspaceId = String(form.get('workspaceId') ?? '')
    const membership = await requireMembership(workspaceId, 'owner')
    const file = form.get('file')
    if (!(file instanceof File)) throw new DaymarkError('validation_error', 'Choose a PNG, JPEG or WebP logo.')
    const extension = allowed.get(file.type)
    if (!extension) throw new DaymarkError('validation_error', 'Use a PNG, JPEG or WebP logo.')
    if (file.size > 1_048_576) throw new DaymarkError('validation_error', 'Logo files must be 1 MB or smaller.')

    const path = `${membership.workspaceId}/logo.${extension}`
    const admin = createAdminClient()
    const bytes = new Uint8Array(await file.arrayBuffer())
    const { error: uploadError } = await admin.storage.from('business-logos').upload(path, bytes, {
      upsert: true,
      contentType: file.type,
      cacheControl: '3600',
    })
    if (uploadError) throw new DaymarkError('validation_error', 'Could not store this logo.')
    const { error } = await admin.from('workspaces').update({ logo_path: path }).eq('id', membership.workspaceId)
    if (error) throw new DaymarkError('validation_error', 'Could not save this logo.')
    return json({ workspace: await loadWorkspaceData(membership.workspaceId) }, 200, id)
  } catch (error) {
    return fail(error, id)
  }
}
