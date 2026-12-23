import { requireMembership } from '@/lib/server/auth'
import { loadWorkspaceData } from '@/lib/server/workspace'
import { createAdminClient } from '@/lib/supabase/admin'
import { assertSameOrigin, fail, json, requestId } from '@/lib/server/http'
import { DaymarkError } from '@/lib/server/errors'
import { normalizeWidgetConfig, publicMediaUrl } from '@/lib/widget-config'
import type { Json } from '@/lib/database.types'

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
    const kind = String(form.get('kind') ?? '')
    const membership = await requireMembership(workspaceId, 'owner')
    if (kind !== 'cover' && kind !== 'thankYou') throw new DaymarkError('validation_error', 'Choose a cover or thank-you image.')
    const file = form.get('file')
    if (!(file instanceof File)) throw new DaymarkError('validation_error', 'Choose a PNG, JPEG or WebP image.')
    const extension = allowed.get(file.type)
    if (!extension) throw new DaymarkError('validation_error', 'Use a PNG, JPEG or WebP image.')
    if (file.size > 4_194_304) throw new DaymarkError('validation_error', 'Images must be 4 MB or smaller.')

    const path = `${membership.workspaceId}/${kind}-${Date.now()}.${extension}`
    const admin = createAdminClient()
    const bytes = new Uint8Array(await file.arrayBuffer())
    const { error: uploadError } = await admin.storage.from('widget-media').upload(path, bytes, {
      contentType: file.type,
      cacheControl: '3600',
    })
    if (uploadError) throw new DaymarkError('validation_error', 'Could not store this image.')

    const { data: widget } = await admin.from('widget_settings').select('*').eq('workspace_id', membership.workspaceId).single()
    const config = normalizeWidgetConfig(widget?.config, widget ?? undefined)
    const next = {
      ...config,
      coverImagePath: kind === 'cover' ? path : config.coverImagePath,
      thankYouImagePath: kind === 'thankYou' ? path : config.thankYouImagePath,
    }
    const { coverImageUrl: _cover, thankYouImageUrl: _thanks, ...stored } = next
    const { error } = await admin.from('widget_settings').update({ config: stored as unknown as Json }).eq('workspace_id', membership.workspaceId)
    if (error) throw new DaymarkError('validation_error', 'Could not save this image.')
    const previous = kind === 'cover' ? config.coverImagePath : config.thankYouImagePath
    if (previous && previous !== path) await admin.storage.from('widget-media').remove([previous])
    return json({ workspace: await loadWorkspaceData(membership.workspaceId), url: publicMediaUrl(path), path }, 200, id)
  } catch (error) {
    return fail(error, id)
  }
}

export async function DELETE(request: Request) {
  const id = requestId(request)
  try {
    assertSameOrigin(request)
    const body = await request.json() as { workspaceId?: string; kind?: string }
    const membership = await requireMembership(String(body.workspaceId ?? ''), 'owner')
    if (body.kind !== 'cover' && body.kind !== 'thankYou') throw new DaymarkError('validation_error', 'Choose a cover or thank-you image.')
    const admin = createAdminClient()
    const { data: widget } = await admin.from('widget_settings').select('*').eq('workspace_id', membership.workspaceId).single()
    const config = normalizeWidgetConfig(widget?.config, widget ?? undefined)
    const path = body.kind === 'cover' ? config.coverImagePath : config.thankYouImagePath
    if (path) await admin.storage.from('widget-media').remove([path])
    const next = {
      ...config,
      coverImagePath: body.kind === 'cover' ? null : config.coverImagePath,
      thankYouImagePath: body.kind === 'thankYou' ? null : config.thankYouImagePath,
    }
    const { coverImageUrl: _cover, thankYouImageUrl: _thanks, ...stored } = next
    const { error } = await admin.from('widget_settings').update({ config: stored as unknown as Json }).eq('workspace_id', membership.workspaceId)
    if (error) throw new DaymarkError('validation_error', 'Could not remove this image.')
    return json({ workspace: await loadWorkspaceData(membership.workspaceId) }, 200, id)
  } catch (error) {
    return fail(error, id)
  }
}
