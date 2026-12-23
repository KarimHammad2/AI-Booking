'use client'

import * as React from 'react'
import { toast } from 'sonner'
import { AnalyticsWorkspace } from '@/components/analytics-workspace'
import { AgentWorkspace } from '@/components/agent-workspace'
import { AppShell } from '@/components/app-shell'
import { BookingDetailSheet, CancelBookingDialog, NewBookingSheet, RescheduleSheet } from '@/components/booking-sheets'
import { BookingsWorkspace } from '@/components/bookings-workspace'
import { LeadsWorkspace } from '@/components/leads-workspace'
import { Overview } from '@/components/overview'
import { SetupGuide } from '@/components/setup-guide'
import { SetupWorkspace } from '@/components/setup-workspace'
import { useDaymark } from '@/lib/daymark-store'
import { SETUP_GUIDE_PAGES, pageFromSearch } from '@/lib/setup-guide'
import type { Booking, Lead } from '@/lib/daymark-types'

export default function DaymarkDashboard() {
  const { bookings, leads, owner } = useDaymark()
  const [active, setActive] = React.useState('Overview')
  const [newOpen, setNewOpen] = React.useState(false)
  const [prefill, setPrefill] = React.useState<Lead | null>(null)
  const [selected, setSelected] = React.useState<Booking | null>(null)
  const [rescheduleOpen, setRescheduleOpen] = React.useState(false)
  const [cancelOpen, setCancelOpen] = React.useState(false)
  const [calendarFirst, setCalendarFirst] = React.useState(false)
  const liveSelected = selected ? bookings.find(booking => booking.id === selected.id) ?? selected : null

  const selectPage = React.useCallback((name: string) => {
    setActive(name === 'AI agents' ? 'AI bookings' : name)
    if (name === 'Analytics') return
    const params = new URLSearchParams(window.location.search)
    if (name === 'AI bookings' || name === 'AI agents') {
      params.set('view', 'ai-bookings')
      if (!params.get('tab')) params.set('tab', 'setup')
      window.history.replaceState({}, '', `/dashboard?${params}`)
      return
    }
    const slug = Object.entries(SETUP_GUIDE_PAGES).find(([, label]) => label === name)?.[0]
    if (slug === 'ai-bookings') {
      window.history.replaceState({}, '', '/dashboard?view=ai-bookings&tab=setup')
      return
    }
    if (slug && slug !== 'overview') {
      window.history.replaceState({}, '', `/dashboard?page=${slug}`)
      return
    }
    if (params.get('tab') || params.get('range') || params.get('diagnostics') || params.get('view') || params.get('page')) {
      window.history.replaceState({}, '', '/dashboard')
    }
  }, [])

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const requested = pageFromSearch(params)
    if (requested) setActive(requested)
    else if (params.get('view') === 'ai-bookings' || params.get('view') === 'ai-agents' || params.get('tab') === 'setup' || params.get('tab') === 'simulator' || params.get('tab') === 'activity') setActive('AI bookings')
    else if (params.get('tab') || params.get('range') || params.get('diagnostics')) setActive('Analytics')
    if (!params.get('integrations') && !params.get('connection') && !params.get('notice')) return
    setActive('Integrations')
    const notice = params.get('notice')
    const connection = params.get('connection')
    if (notice) toast(notice)
    else if (connection === 'google-failed') toast('Google Calendar could not be connected.')
    else if (connection === 'ghl-failed') toast('GoHighLevel could not be connected.')
    window.history.replaceState({}, '', '/dashboard')
  }, [])

  return (
    <AppShell active={active} onSelect={name => { selectPage(name); setCalendarFirst(false) }}>
      {active === 'Overview' && <Overview bookings={bookings} leads={leads} ownerName={owner.name} onNew={() => { setPrefill(null); setNewOpen(true) }} onOpen={setSelected} onCalendar={() => { selectPage('Bookings'); setCalendarFirst(true) }} onBookings={() => selectPage('Bookings')} onAnalytics={() => selectPage('Analytics')} onOpenGuide={() => selectPage('Setup guide')} onNavigate={selectPage} />}
      {active === 'Setup guide' && <SetupGuide variant="dashboard" onNavigate={selectPage} />}
      {active === 'Bookings' && <BookingsWorkspace bookings={bookings} onNew={() => { setPrefill(null); setNewOpen(true) }} onOpen={setSelected} initialView={calendarFirst ? 'Calendar' : 'List'} />}
      {active === 'Leads' && <LeadsWorkspace onBookLead={lead => { setPrefill(lead); setNewOpen(true) }} />}
      {active === 'Analytics' && <React.Suspense fallback={<p className="text-sm text-muted-foreground">Loading analytics…</p>}><AnalyticsWorkspace /></React.Suspense>}
      {(active === 'AI bookings' || active === 'AI agents') && <AgentWorkspace onOpenBooking={setSelected} />}
      <SetupWorkspace page={active} onNavigate={selectPage} />
      <NewBookingSheet open={newOpen} onOpenChange={setNewOpen} prefill={prefill} />
      <BookingDetailSheet booking={liveSelected} onClose={() => setSelected(null)} onReschedule={() => setRescheduleOpen(true)} onCancel={() => setCancelOpen(true)} />
      <RescheduleSheet booking={liveSelected} open={rescheduleOpen} onOpenChange={setRescheduleOpen} />
      <CancelBookingDialog booking={liveSelected} open={cancelOpen} onOpenChange={setCancelOpen} />
    </AppShell>
  )
}
