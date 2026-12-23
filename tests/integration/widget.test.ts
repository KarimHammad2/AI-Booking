import { createClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { defaultWidgetConfig } from '../../lib/widget-config'

const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL
const secret = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY
const origin = process.env.NEXT_PUBLIC_APP_ORIGIN ?? 'http://localhost:3000'
const enabled = Boolean(url && secret)

async function createBusiness() {
  const admin = createClient(url!, secret!, { auth: { persistSession: false, autoRefreshToken: false } })
  const email = `widget-${Date.now()}@example.com`
  const { data: created, error } = await admin.auth.admin.createUser({ email, password: 'twelvechars!!', email_confirm: true })
  expect(error).toBeNull()
  const slug = `widget-studio-${Date.now()}`
  const { data: workspaceId, error: workspaceError } = await admin.rpc('daymark_create_workspace', {
    p_user_id: created.user!.id,
    p_name: 'Widget Studio',
    p_location: 'Leeds',
    p_slug: slug,
    p_service_name: 'Consultation',
    p_duration: 30,
    p_meeting_type: 'In person',
    p_days_open: [true, true, true, true, true, true, true],
    p_opening: '09:00',
    p_closing: '17:00',
  })
  expect(workspaceError).toBeNull()
  return { admin, slug, workspaceId: workspaceId as string, email }
}

describe.skipIf(!enabled)('widget builder', () => {
  it('rejects a booking that skips a required custom field and stores answers when complete', async () => {
    const { admin, slug, workspaceId } = await createBusiness()
    const config = defaultWidgetConfig()
    config.fields.push({ id: 'child', type: 'text', label: 'Child name', placeholder: '', help: '', required: true, options: [], hidden: false })
    const { error: saveError } = await admin.from('widget_settings').update({ config }).eq('workspace_id', workspaceId)
    expect(saveError).toBeNull()

    const services = await fetch(`${origin}/api/v1/businesses/${slug}/services`, { headers: { 'x-daymark-transport': 'widget' } }).then(response => response.json()) as { services: Array<{ id: string }>; widget: { config: { fields: Array<{ id: string }> } } }
    expect(services.widget.config.fields.some(field => field.id === 'child')).toBe(true)
    const from = new Date()
    from.setDate(from.getDate() + 2)
    const date = from.toISOString().slice(0, 10)
    const availability = await fetch(`${origin}/api/v1/businesses/${slug}/availability?service_id=${services.services[0].id}&from=${date}&to=${date}`, { headers: { 'x-daymark-transport': 'widget' } }).then(response => response.json()) as { slots: Array<{ start: string }> }
    expect(availability.slots.length).toBeGreaterThan(0)

    const session = await fetch(`${origin}/api/v1/businesses/${slug}/widget-session`, { method: 'POST' }).then(response => response.json()) as { session_token: string }
    const missing = await fetch(`${origin}/api/v1/businesses/${slug}/booking-intents`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-daymark-transport': 'widget', 'x-daymark-widget-session': session.session_token },
      body: JSON.stringify({ service_id: services.services[0].id, start: availability.slots[0].start, name: 'Alex Morgan', email: `missing-${Date.now()}@example.com`, session_id: 'missing' }),
    })
    expect(missing.status).toBe(400)

    const preparedResponse = await fetch(`${origin}/api/v1/businesses/${slug}/booking-intents`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-daymark-transport': 'widget', 'x-daymark-widget-session': session.session_token },
      body: JSON.stringify({ service_id: services.services[0].id, start: availability.slots[0].start, name: 'Alex Morgan', email: `complete-${Date.now()}@example.com`, answers: { child: 'Sam' }, session_id: 'complete' }),
    })
    const prepared = await preparedResponse.json() as { intent_id: string; approval_token: string }
    expect(preparedResponse.ok).toBe(true)
    const confirmed = await fetch(`${origin}/api/v1/businesses/${slug}/booking-intents/${prepared.intent_id}/confirm`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'idempotency-key': `widget-${Date.now()}`, 'x-daymark-transport': 'widget', 'x-daymark-widget-session': session.session_token },
      body: JSON.stringify({ approval_token: prepared.approval_token, answers: { name: 'Alex Morgan', email: `complete-${Date.now()}@example.com`, child: 'Sam' } }),
    })
    expect(confirmed.ok).toBe(true)
    const { data: bookings } = await admin.from('bookings').select('answers').eq('workspace_id', workspaceId)
    expect(bookings?.[0]?.answers).toEqual([{ fieldId: 'child', label: 'Child name', type: 'text', value: 'Sam' }])
  }, 60_000)

  it('records a widget load and keeps media uploads owner-only', async () => {
    const { admin, slug, workspaceId } = await createBusiness()
    const { data: widget } = await admin.from('widget_settings').select('public_installation_id').eq('workspace_id', workspaceId).single()
    const seen = await fetch(`${origin}/api/v1/businesses/${slug}/widget-seen`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'https://example.com' },
      body: JSON.stringify({ installation_id: widget!.public_installation_id }),
    })
    expect(seen.ok).toBe(true)
    const { data: updated } = await admin.from('widget_settings').select('last_seen_origin, last_seen_at').eq('workspace_id', workspaceId).single()
    expect(updated?.last_seen_origin).toBe('https://example.com')
    expect(updated?.last_seen_at).toBeTruthy()

    const denied = await fetch(`${origin}/api/app/widget-media`, { method: 'POST', body: new FormData() })
    expect(denied.status).toBeGreaterThanOrEqual(400)
  }, 60_000)
})
