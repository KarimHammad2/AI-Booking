import { createClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'

const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL
const secret = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY
const origin = process.env.NEXT_PUBLIC_APP_ORIGIN ?? 'http://localhost:3000'
const enabled = Boolean(url && secret)

describe.skipIf(!enabled)('analytics fixture totals', () => {
  it('matches the documented attribution fixture', async () => {
    const admin = createClient(url!, secret!, { auth: { persistSession: false, autoRefreshToken: false } })
    const stamp = Date.now()
    const { data: created } = await admin.auth.admin.createUser({ email: `analytics-${stamp}@example.com`, password: 'twelvechars!!', email_confirm: true })
    const slug = `analytics-${stamp}`
    const { data: workspaceId } = await admin.rpc('daymark_create_workspace', {
      p_user_id: created.user!.id, p_name: 'Analytics Studio', p_location: 'Leeds', p_slug: slug, p_service_name: 'Consultation', p_duration: 30,
      p_meeting_type: 'In person', p_days_open: [true, true, true, true, true, true, true], p_opening: '09:00', p_closing: '17:00',
    })
    const { data: widget } = await admin.from('widget_settings').select('public_installation_id').eq('workspace_id', workspaceId).single()
    const { data: installation } = await admin.from('tracking_installations').select('id').eq('workspace_id', workspaceId).single()
    const rows = [
      ['S01', 'V01', 3, 'https://chatgpt.com/c/1', 'confirmed', true],
      ['S02', 'V02', 2, 'https://google.com/search', 'confirmed', true],
      ['S03', 'V03', 3, '', 'confirmed', true],
      ['S04', 'V04', 2, 'https://www.perplexity.ai/search', 'none', false],
      ['S05', 'V05', 2, 'https://google.com/search', 'review', false],
      ['S06', 'V06', 3, 'https://example.com/blog', 'slot_selected', false],
      ['S07', 'V07', 2, '', 'availability_checked', false],
      ['S08', 'V08', 2, 'https://google.com/search', 'service_selected', false],
      ['S09', 'V09', 1, 'https://example.com/blog', 'opened', false],
      ['S10', 'V10', 2, 'https://chatgpt.com/c/2', 'none', false],
      ['S11', 'V01', 2, '', 'none', false],
      ['S12', 'V02', 1, 'https://google.com/search', 'none', false],
    ] as const
    const stages = ['opened', 'service_selected', 'availability_checked', 'slot_selected', 'review', 'confirmed']
    const names: Record<string, string[]> = {
      opened: ['widget_opened'],
      service_selected: ['widget_opened', 'service_selected'],
      availability_checked: ['widget_opened', 'service_selected', 'availability_checked'],
      slot_selected: ['widget_opened', 'service_selected', 'availability_checked', 'slot_selected'],
      review: ['widget_opened', 'service_selected', 'availability_checked', 'slot_selected', 'review_viewed'],
      confirmed: ['widget_opened', 'service_selected', 'availability_checked', 'slot_selected', 'review_viewed'],
    }
    const started = new Date(Date.now() - 60 * 60_000).toISOString()
    for (const [session, visitor, views, referrer, stage] of rows) {
      await admin.from('analytics_sessions').insert({
        workspace_id: workspaceId, installation_id: installation!.id, environment: 'test', visitor_id: visitor, session_id: session,
        started_at: started, last_seen_at: started, entry_source: referrer.includes('chatgpt') || referrer.includes('perplexity') ? new URL(referrer).hostname : referrer.includes('google') ? 'google.com' : referrer ? 'example.com' : 'direct',
        entry_source_kind: referrer.includes('chatgpt') || referrer.includes('perplexity') ? 'ai_referral' : referrer.includes('google') ? 'organic' : referrer ? 'referral' : 'direct',
        referrer_host: referrer ? new URL(referrer).hostname : null, consent: 'granted',
      })
      for (let view = 0; view < views; view += 1) {
        await admin.from('analytics_events').insert({
          workspace_id: workspaceId, environment: 'test', event_id: `${session}:view:${view}`, name: 'page_view', evidence: 'browser', event_time: started, session_id: session,
        })
      }
      const events = names[stage] ?? []
      for (const name of events) {
        await admin.from('analytics_events').insert({
          workspace_id: workspaceId, environment: 'test', event_id: `${session}:${name}`, name, evidence: 'browser', event_time: started, session_id: session, flow_id: session,
        })
      }
      if (stage === 'confirmed') {
        const { data: service } = await admin.from('services').select('id, resource_id').eq('workspace_id', workspaceId).single()
        const { data: lead } = await admin.from('leads').insert({
          workspace_id: workspaceId, email: `${session}@example.com`, email_normalized: `${session}@example.com`, name: session, first_source: 'Website', stage: 'Booked',
        }).select('id').single()
        const { error: websiteBookingError } = await admin.from('bookings').insert({
          workspace_id: workspaceId, resource_id: service!.resource_id, service_id: service!.id, lead_id: lead!.id, public_reference: `DM-${session}`,
          contact_name: session, contact_email: `${session}@example.com`, service_name: 'Consultation', duration_minutes: 30,
          starts_at: new Date(Date.now() + 86400000).toISOString(), ends_at: new Date(Date.now() + 86400000 + 1800000).toISOString(),
          timezone: 'Europe/London', local_date: '2027-01-21', local_time: '10:00', source: 'Website', transport: 'widget', status: 'confirmed',
          receipt_token_hash: `${stamp}-${session}-receipt`, confirmed_at: new Date().toISOString(), analytics_session_id: session,
        })
        expect(websiteBookingError).toBeNull()
      }
    }
    const journeys = [
      ['J01', 'C01', 'webmcp', 5, 'S04', 'confirmed', 'B04'],
      ['J02', 'C02', 'remote_mcp', 5, null, 'confirmed', 'B05'],
      ['J03', 'C02', 'remote_mcp', 4, null, 'declined', null],
      ['J04', 'C03', 'agent_rest', 2, null, 'no_slots', null],
    ] as const
    for (const [run, client, transport, calls, session, outcome, booking] of journeys) {
      const { data: agent } = await admin.from('agent_runs').insert({
        workspace_id: workspaceId, environment: 'test', run_id: run, client_id: client, client_evidence: 'verified', transport, started_at: started, outcome, session_id: session, booking_id: null,
      }).select('id').single()
      for (let index = 0; index < calls; index += 1) {
        await admin.from('agent_calls').insert({
          workspace_id: workspaceId, run_id: agent!.id, tool: index === 0 ? 'get_availability' : 'prepare_booking', transport, outcome: outcome === 'no_slots' && index === 0 ? 'no_slots' : 'ok', request_id: `${run}:${index}`,
        })
      }
      if (outcome === 'confirmed' && booking) {
        const { data: service } = await admin.from('services').select('id, resource_id').eq('workspace_id', workspaceId).single()
        const { data: lead } = await admin.from('leads').insert({
          workspace_id: workspaceId, email: `${booking}@example.com`, email_normalized: `${booking}@example.com`, name: booking, first_source: 'AI agent', stage: 'Booked',
        }).select('id').single()
        const { data: saved, error: bookingError } = await admin.from('bookings').insert({
          workspace_id: workspaceId, resource_id: service!.resource_id, service_id: service!.id, lead_id: lead!.id, public_reference: booking,
          contact_name: booking, contact_email: `${booking}@example.com`, service_name: 'Consultation', duration_minutes: 30,
          starts_at: new Date(Date.now() + 2 * 86400000).toISOString(), ends_at: new Date(Date.now() + 2 * 86400000 + 1800000).toISOString(),
          timezone: 'Europe/London', local_date: '2027-01-22', local_time: '10:30', source: 'AI agent', transport, status: 'confirmed',
          receipt_token_hash: `${stamp}-${booking}-receipt`, confirmed_at: new Date().toISOString(), analytics_session_id: session, verified_client_id: client,
        }).select('id').single()
        expect(bookingError).toBeNull()
        await admin.from('agent_runs').update({ booking_id: saved!.id, intent_id: saved!.id }).eq('id', agent!.id)
      }
    }
    const { data: service } = await admin.from('services').select('id, resource_id').eq('workspace_id', workspaceId).single()
    const { data: staffLead } = await admin.from('leads').insert({ workspace_id: workspaceId, email: 'b06@example.com', email_normalized: 'b06@example.com', name: 'Staff', first_source: 'Manual', stage: 'Booked' }).select('id').single()
    await admin.from('bookings').insert({
      workspace_id: workspaceId, resource_id: service!.resource_id, service_id: service!.id, lead_id: staffLead!.id, public_reference: 'B06',
      contact_name: 'Staff', contact_email: 'b06@example.com', service_name: 'Consultation', duration_minutes: 30,
      starts_at: new Date(Date.now() + 3 * 86400000).toISOString(), ends_at: new Date(Date.now() + 3 * 86400000 + 1800000).toISOString(),
      timezone: 'Europe/London', local_date: '2027-01-23', local_time: '11:00', source: 'Manual', transport: 'dashboard', status: 'confirmed',
      receipt_token_hash: `${stamp}-b06-receipt`, confirmed_at: new Date().toISOString(),
    })
    for (const email of ['e1@example.com', 'e2@example.com']) {
      await admin.from('leads').insert({ workspace_id: workspaceId, email, email_normalized: email, name: email, first_source: 'Website', stage: 'New' })
    }
    for (let index = 0; index < 10; index += 1) {
      await admin.from('analytics_events').insert({ workspace_id: workspaceId, environment: 'test', event_id: `crawler:${index}`, name: 'server_fetch', evidence: 'server', event_time: started, metadata: { automation: 'crawler' } })
    }
    await admin.from('analytics_events').insert({ workspace_id: workspaceId, environment: 'test', event_id: 'S01:view:0', name: 'page_view', evidence: 'browser', event_time: started, session_id: 'S01' })

    const from = new Date(Date.now() - 2 * 60 * 60_000).toISOString()
    const to = new Date(Date.now() + 60 * 60_000).toISOString()
    const { data: report, error } = await admin.rpc('daymark_report_period', { p_workspace_id: workspaceId, p_from: from, p_to: to, p_environment: 'test' })
    expect(error).toBeNull()
    const totals = report as Record<string, number | number[]>
    expect([totals.visitors, totals.sessions, totals.page_views]).toEqual([10, 12, 25])
    expect(totals.website_funnel).toEqual([12, 8, 7, 6, 5, 4, 3, 3])
    expect(totals.linked_sessions).toBe(4)
    expect(totals.widget_opens).toBe(8)
    expect(totals.widget_bookings).toBe(3)
    expect([totals.ai_referred_visitors, totals.ai_referred_sessions, totals.ai_referral_converted_sessions]).toEqual([3, 3, 2])
    expect([totals.agent_journeys, totals.agent_clients, totals.agent_calls]).toEqual([4, 3, 16])
    expect(totals.agent_funnel).toEqual([4, 4, 3, 2, 2])
    expect(totals.agent_confirmed).toBe(2)
    expect([totals.confirmed_bookings, totals.website_bookings, totals.ai_bookings, totals.manual_bookings]).toEqual([6, 3, 2, 1])
    expect(totals.ai_influenced_bookings).toBe(3)
    expect([totals.new_leads, totals.converted_leads]).toEqual([8, 6])
    expect(totals.crawler_requests).toBe(10)
    void origin
  }, 60_000)
})
