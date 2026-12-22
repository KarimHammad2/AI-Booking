'use client'

import * as React from 'react'
import { AgentWorkspace } from '@/components/agent-workspace'
import { AppShell } from '@/components/app-shell'
import { BookingDetailSheet, CancelBookingDialog, NewBookingSheet, RescheduleSheet } from '@/components/booking-sheets'
import { BookingsWorkspace } from '@/components/bookings-workspace'
import { LeadsWorkspace } from '@/components/leads-workspace'
import { Overview } from '@/components/overview'
import { SetupWorkspace } from '@/components/setup-workspace'
import { useDaymark } from '@/lib/daymark-store'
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

  return (
    <AppShell active={active} onSelect={name => { setActive(name); setCalendarFirst(false) }}>
      {active === 'Overview' && <Overview bookings={bookings} leads={leads} ownerName={owner.name} onNew={() => { setPrefill(null); setNewOpen(true) }} onOpen={setSelected} onCalendar={() => { setActive('Bookings'); setCalendarFirst(true) }} onBookings={() => setActive('Bookings')} />}
      {active === 'Bookings' && <BookingsWorkspace bookings={bookings} onNew={() => { setPrefill(null); setNewOpen(true) }} onOpen={setSelected} initialView={calendarFirst ? 'Calendar' : 'List'} />}
      {active === 'Leads' && <LeadsWorkspace onBookLead={lead => { setPrefill(lead); setNewOpen(true) }} />}
      {active === 'AI agents' && <AgentWorkspace onOpenBooking={setSelected} />}
      <SetupWorkspace page={active} onNavigate={setActive} />
      <NewBookingSheet open={newOpen} onOpenChange={setNewOpen} prefill={prefill} />
      <BookingDetailSheet booking={liveSelected} onClose={() => setSelected(null)} onReschedule={() => setRescheduleOpen(true)} onCancel={() => setCancelOpen(true)} />
      <RescheduleSheet booking={liveSelected} open={rescheduleOpen} onOpenChange={setRescheduleOpen} />
      <CancelBookingDialog booking={liveSelected} open={cancelOpen} onOpenChange={setCancelOpen} />
    </AppShell>
  )
}
