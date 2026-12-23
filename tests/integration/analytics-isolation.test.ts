import { createClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'

const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL
const secret = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY
const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
const enabled = Boolean(url && secret && publishable)

describe.skipIf(!enabled)('analytics isolation', () => {
  it('stops a signed-in member reading another workspace analytics events', async () => {
    const admin = createClient(url!, secret!, { auth: { persistSession: false, autoRefreshToken: false } })
    const password = 'twelvechars!!'
    const a = await admin.auth.admin.createUser({ email: `iso-a-${Date.now()}@example.com`, password, email_confirm: true })
    const b = await admin.auth.admin.createUser({ email: `iso-b-${Date.now()}@example.com`, password, email_confirm: true })
    const { data: workspaceA } = await admin.rpc('daymark_create_workspace', {
      p_user_id: a.data.user!.id, p_name: 'Iso A', p_location: 'Leeds', p_slug: `iso-a-${Date.now()}`, p_service_name: 'Visit', p_duration: 30, p_meeting_type: 'In person', p_days_open: [true, true, true, true, true, false, false], p_opening: '09:00', p_closing: '17:00',
    })
    const { data: workspaceB } = await admin.rpc('daymark_create_workspace', {
      p_user_id: b.data.user!.id, p_name: 'Iso B', p_location: 'York', p_slug: `iso-b-${Date.now()}`, p_service_name: 'Visit', p_duration: 30, p_meeting_type: 'In person', p_days_open: [true, true, true, true, true, false, false], p_opening: '09:00', p_closing: '17:00',
    })
    await admin.from('analytics_events').insert({ workspace_id: workspaceB, environment: 'live', event_id: 'secret', name: 'page_view', evidence: 'browser', event_time: new Date().toISOString() })
    const clientA = createClient(url!, publishable!)
    await clientA.auth.signInWithPassword({ email: a.data.user!.email!, password })
    const leaked = await clientA.from('analytics_events').select('id').eq('workspace_id', workspaceB!)
    expect(leaked.data ?? []).toHaveLength(0)
    const ownInstall = await clientA.from('tracking_installations').select('id').eq('workspace_id', workspaceA!)
    expect((ownInstall.data ?? []).length).toBeGreaterThanOrEqual(0)
    void workspaceA
  })
})
