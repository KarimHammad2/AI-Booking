import { createClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'

const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL
const secret = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY
const origin = process.env.NEXT_PUBLIC_APP_ORIGIN ?? 'http://localhost:3000'
const enabled = Boolean(url && secret)

describe.skipIf(!enabled)('analytics ingest', () => {
  it('accepts a consented page view, drops a replay, and ignores a booking confirmation from the browser', async () => {
    const admin = createClient(url!, secret!, { auth: { persistSession: false, autoRefreshToken: false } })
    const { data: created } = await admin.auth.admin.createUser({ email: `track-${Date.now()}@example.com`, password: 'twelvechars!!', email_confirm: true })
    const slug = `track-${Date.now()}`
    const { data: workspaceId } = await admin.rpc('daymark_create_workspace', {
      p_user_id: created.user!.id, p_name: 'Track Studio', p_location: 'Leeds', p_slug: slug, p_service_name: 'Consultation', p_duration: 30,
      p_meeting_type: 'In person', p_days_open: [true, true, true, true, true, true, true], p_opening: '09:00', p_closing: '17:00',
    })
    const { data: widget } = await admin.from('widget_settings').select('public_installation_id').eq('workspace_id', workspaceId).single()
    const event = {
      event_id: 'view-1',
      name: 'page_view',
      event_time: new Date().toISOString(),
      session_id: 'sess-1',
      visitor_id: 'vis-1',
      path: '/',
      referrer: 'https://chatgpt.com/c/1',
      width: 1280,
    }
    const first = await fetch(`${origin}/api/analytics/collect`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin },
      body: JSON.stringify({ installation_id: widget!.public_installation_id, consent: 'granted', host_page: true, events: [event] }),
    })
    expect(first.ok).toBe(true)
    const replay = await fetch(`${origin}/api/analytics/collect`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin },
      body: JSON.stringify({ installation_id: widget!.public_installation_id, consent: 'granted', host_page: true, events: [event] }),
    })
    expect(replay.ok).toBe(true)
    const forged = await fetch(`${origin}/api/analytics/collect`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin },
      body: JSON.stringify({ installation_id: widget!.public_installation_id, consent: 'granted', host_page: true, events: [{ ...event, event_id: 'confirm-1', name: 'booking_confirmed' }] }),
    })
    expect(forged.ok).toBe(true)
    const denied = await fetch(`${origin}/api/analytics/collect`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin },
      body: JSON.stringify({ installation_id: widget!.public_installation_id, consent: 'denied', host_page: true, events: [{ ...event, event_id: 'view-denied' }] }),
    })
    expect(denied.ok).toBe(true)
    const { data: events } = await admin.from('analytics_events').select('name, event_id').eq('workspace_id', workspaceId)
    expect((events ?? []).filter(item => item.name === 'page_view')).toHaveLength(1)
    expect((events ?? []).some(item => item.name === 'booking_confirmed')).toBe(false)
    const { data: leads } = await admin.from('leads').select('id').eq('workspace_id', workspaceId)
    expect(leads ?? []).toHaveLength(0)
  }, 60_000)
})
