import { createClient } from '@supabase/supabase-js'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { startFakeProviders } from '../helpers/fake-providers'

const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL
const secret = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY
const enabled = Boolean(url && secret && process.env.DAYMARK_TOKEN_ENCRYPTION_KEY)

describe.skipIf(!enabled)('fake provider sync', () => {
  let fake: Awaited<ReturnType<typeof startFakeProviders>>

  beforeAll(async () => {
    fake = await startFakeProviders()
    process.env.DAYMARK_GOOGLE_API_BASE = fake.base
    process.env.DAYMARK_GOOGLE_OAUTH_BASE = fake.base
    process.env.DAYMARK_GHL_API_BASE = fake.base
    process.env.DAYMARK_GHL_OAUTH_BASE = fake.base
  })

  afterAll(async () => {
    await fake.close()
  })

  it('stores credentials, lists calendars, writes once, and cancels the mapped HighLevel appointment', async () => {
    const { storeCredentials } = await import('../../lib/server/credentials')
    const { listGoogleCalendars, getGoogleBusy, ensureDaymarkCalendar } = await import('../../lib/server/google')
    const { runWorker } = await import('../../lib/server/worker')
    const admin = createClient(url!, secret!, { auth: { persistSession: false, autoRefreshToken: false } })
    const { data: created } = await admin.auth.admin.createUser({ email: `provider-${Date.now()}@example.com`, password: 'twelvechars!!', email_confirm: true })
    const slug = `provider-${Date.now()}`
    const { data: workspaceId } = await admin.rpc('daymark_create_workspace', {
      p_user_id: created.user!.id, p_name: 'Provider Studio', p_location: 'Leeds', p_slug: slug, p_service_name: 'Consultation', p_duration: 30,
      p_meeting_type: 'In person', p_days_open: [true, true, true, true, true, true, true], p_opening: '09:00', p_closing: '17:00',
    })
    await admin.from('schedule_settings').update({ avoid_calendar_conflicts: true }).eq('workspace_id', workspaceId)
    const { data: google } = await admin.from('connections').upsert({ workspace_id: workspaceId, provider: 'google', status: 'connected', account_label: 'Google Calendar' }, { onConflict: 'workspace_id,provider' }).select('id').single()
    const { data: ghl } = await admin.from('connections').upsert({ workspace_id: workspaceId, provider: 'gohighlevel', status: 'connected', account_label: 'GoHighLevel', ghl_location_id: 'loc-1', ghl_calendar_id: 'ghl-cal' }, { onConflict: 'workspace_id,provider' }).select('id').single()
    await storeCredentials(google!.id, workspaceId as string, { access_token: 'old', refresh_token: 'fake-refresh', expiry: Date.now() - 1000 })
    await storeCredentials(ghl!.id, workspaceId as string, { access_token: 'ghl', refresh_token: 'fake-refresh', expiry: Date.now() + 3600_000 })

    await admin.from('connections').update({ google_calendar_id: 'primary' }).eq('id', google!.id)
    const writeCalendar = await ensureDaymarkCalendar(workspaceId as string)
    expect(writeCalendar?.id).toBe('daymark-cal')
    const calendars = await listGoogleCalendars(workspaceId as string)
    expect(calendars[0]?.id).toBe('primary')
    const busy = await getGoogleBusy(workspaceId as string, new Date(), new Date(Date.now() + 3600_000))
    expect(busy.status).toBe('ok')

    const { data: service } = await admin.from('services').select('id, resource_id').eq('workspace_id', workspaceId).single()
    const { data: lead } = await admin.from('leads').insert({ workspace_id: workspaceId, email: 'pat@example.com', email_normalized: 'pat@example.com', name: 'Pat', first_source: 'Website', stage: 'Booked' }).select('id').single()
    const { data: booking, error: bookingError } = await admin.from('bookings').insert({
      workspace_id: workspaceId, resource_id: service!.resource_id, service_id: service!.id, lead_id: lead!.id, public_reference: 'DM-PROV',
      contact_name: 'Pat', contact_email: 'pat@example.com', service_name: 'Consultation', duration_minutes: 30,
      starts_at: new Date(Date.now() + 86400000).toISOString(), ends_at: new Date(Date.now() + 90000000).toISOString(),
      timezone: 'Europe/London', local_date: '2027-01-21', local_time: '10:00', source: 'Website', transport: 'widget', status: 'confirmed',
      receipt_token_hash: `provider-receipt-${Date.now()}`, confirmed_at: new Date().toISOString(), calendar_state: 'pending', crm_state: 'pending',
    }).select('id').single()
    expect(bookingError).toBeNull()
    await admin.from('outbox_jobs').insert({ workspace_id: workspaceId, kind: 'calendar_create', entity_type: 'booking', entity_id: booking!.id, dedupe_key: `${workspaceId}:${booking!.id}:calendar_create`, payload: {} })
    await runWorker(10)
    await admin.from('outbox_jobs').insert({ workspace_id: workspaceId, kind: 'calendar_create', entity_type: 'booking', entity_id: booking!.id, dedupe_key: `${workspaceId}:${booking!.id}:calendar_create_retry`, payload: {} })
    await runWorker(10)
    expect(fake.state.googleWrites).toBe(1)

    await runWorker(10)
    expect(fake.state.ghlWrites).toBe(1)
    await admin.from('outbox_jobs').insert({ workspace_id: workspaceId, kind: 'crm_sync_booking', entity_type: 'booking', entity_id: booking!.id, dedupe_key: `${workspaceId}:${booking!.id}:crm_retry`, payload: {} })
    await runWorker(10)
    expect(fake.state.ghlAppointments.size).toBe(1)

    await admin.from('bookings').update({ status: 'cancelled' }).eq('id', booking!.id)
    await admin.from('outbox_jobs').insert({ workspace_id: workspaceId, kind: 'crm_cancel', entity_type: 'booking', entity_id: booking!.id, dedupe_key: `${workspaceId}:${booking!.id}:crm_cancel`, payload: {} })
    await runWorker(10)
    expect(fake.state.ghlAppointments.size).toBe(0)

    const { data: enquiry } = await admin.from('leads').insert({ workspace_id: workspaceId, email: 'enquiry@example.com', email_normalized: 'enquiry@example.com', name: 'Enq', first_source: 'Website', stage: 'New' }).select('id').single()
    await admin.from('outbox_jobs').insert({ workspace_id: workspaceId, kind: 'crm_enquiry', entity_type: 'lead', entity_id: enquiry!.id, dedupe_key: `${workspaceId}:${enquiry!.id}:enquiry`, payload: {} })
    await runWorker(10)
    const { data: synced } = await admin.from('leads').select('crm_state').eq('id', enquiry!.id).single()
    expect(synced?.crm_state).toBe('synced')
    expect(fake.state.ghlContacts.has('enquiry@example.com')).toBe(true)
  }, 60_000)
})
