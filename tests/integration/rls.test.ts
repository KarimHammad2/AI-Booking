import { createClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'

const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL
const secret = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY
const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
const enabled = Boolean(url && secret && publishable)

describe.skipIf(!enabled)('tenant isolation', () => {
  it('stops one business reading another business bookings', async () => {
    const admin = createClient(url!, secret!, { auth: { persistSession: false, autoRefreshToken: false } })
    const password = 'twelvechars!!'
    const a = await admin.auth.admin.createUser({ email: `a-${Date.now()}@example.com`, password, email_confirm: true })
    const b = await admin.auth.admin.createUser({ email: `b-${Date.now()}@example.com`, password, email_confirm: true })
    const { data: workspaceA } = await admin.rpc('daymark_create_workspace', {
      p_user_id: a.data.user!.id, p_name: 'Alpha', p_location: 'Leeds', p_slug: `alpha-${Date.now()}`, p_service_name: 'Visit', p_duration: 30, p_meeting_type: 'In person', p_days_open: [true, true, true, true, true, false, false], p_opening: '09:00', p_closing: '17:00',
    })
    const { data: workspaceB } = await admin.rpc('daymark_create_workspace', {
      p_user_id: b.data.user!.id, p_name: 'Beta', p_location: 'York', p_slug: `beta-${Date.now()}`, p_service_name: 'Visit', p_duration: 30, p_meeting_type: 'In person', p_days_open: [true, true, true, true, true, false, false], p_opening: '09:00', p_closing: '17:00',
    })
    const clientA = createClient(url!, publishable!)
    await clientA.auth.signInWithPassword({ email: a.data.user!.email!, password })
    const own = await clientA.from('workspaces').select('id').eq('id', workspaceA!)
    const other = await clientA.from('workspaces').select('id').eq('id', workspaceB!)
    const bookings = await clientA.from('bookings').select('id').eq('workspace_id', workspaceB!)
    expect(own.data).toHaveLength(1)
    expect(other.data ?? []).toHaveLength(0)
    expect(bookings.data ?? []).toHaveLength(0)
    const anon = createClient(url!, publishable!)
    const leaked = await anon.from('bookings').select('id')
    expect(leaked.data ?? []).toHaveLength(0)
  })
})
