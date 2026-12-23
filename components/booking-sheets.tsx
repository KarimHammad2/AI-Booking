'use client'

import * as React from 'react'
import { CalendarDays, Check, Clock3, Globe, MapPin, Phone, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { Avatar, StatusBadge } from '@/components/status'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Textarea } from '@/components/ui/textarea'
import { daySlots } from '@/lib/availability'
import { useDaymark } from '@/lib/daymark-store'
import { formatClock, formatLongDate, formatRange, isoDate } from '@/lib/format'
import type { Booking, Lead } from '@/lib/daymark-types'

function upcomingFrom(today: string) {
  return Array.from({ length: 14 }, (_, index) => {
    const date = new Date(`${today}T12:00:00`)
    date.setDate(date.getDate() + index)
    return isoDate(date)
  })
}

export function NewBookingSheet({ open, onOpenChange, prefill }: { open: boolean; onOpenChange: (open: boolean) => void; prefill?: Lead | null }) {
  const { serviceList, leads, availability, getAvailableTimes, timesReady, addBooking, today, workspace } = useDaymark()
  const timeFormat = workspace.profile.timeFormat
  const upcomingDates = upcomingFrom(today)
  const [name, setName] = React.useState('')
  const [email, setEmail] = React.useState('')
  const [service, setService] = React.useState(serviceList[0]?.name ?? '')
  const [date, setDate] = React.useState(today)
  const [time, setTime] = React.useState('')
  const [note, setNote] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState('')
  const selected = serviceList.find(item => item.name === service) ?? serviceList[0]
  const times = selected ? getAvailableTimes(date, selected.name) : []
  const slotsReady = selected ? timesReady(date, selected.name) : true
  const slotChoices = selected ? daySlots(availability, date, selected.duration) : []

  React.useEffect(() => {
    if (!open) return
    setName(prefill?.name ?? '')
    setEmail(prefill?.email ?? '')
    setService(prefill?.service ?? serviceList[0]?.name ?? '')
    setDate(today)
    setTime(!prefill && getAvailableTimes(today, serviceList[0]?.name ?? '').includes('10:30') ? '10:30' : '')
    setNote('')
    setError('')
    // Reset only when the sheet opens so later workspace refreshes do not wipe the form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, prefill?.id])

  const submit = async () => {
    if (!selected || !name.trim() || !/^\S+@\S+\.\S+$/.test(email) || !time) {
      setError('Choose a customer, service and available time.')
      return
    }
    setBusy(true)
    try {
      await addBooking({ name: name.trim(), email: email.trim(), phone: prefill?.phone, service: selected.name, date, time, duration: selected.duration, source: 'Manual', location: selected.location, note }, 'Manual')
      toast('Booking created')
      onOpenChange(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create this booking.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col gap-0 overflow-y-auto p-0 sm:max-w-[420px]">
        <SheetHeader className="border-b border-border px-5 sm:px-7 py-6">
          <SheetTitle className="text-[21px] tracking-[-.78px]">New booking</SheetTitle>
          <SheetDescription>Create an appointment for a customer.</SheetDescription>
        </SheetHeader>
        <div className="flex flex-1 flex-col gap-5 px-5 sm:px-7 py-6">
          <label className="text-sm font-medium">Customer
            <Select value={email || null} onValueChange={value => {
              const lead = leads.find(item => item.email === value)
              if (!lead) return
              setName(lead.name)
              setEmail(lead.email)
            }}>
              <SelectTrigger className="mt-1.5 h-10 w-full"><SelectValue placeholder="Choose a contact" /></SelectTrigger>
              <SelectContent>{leads.slice(0, 20).map(lead => <SelectItem key={lead.id} value={lead.email}>{lead.name} · {lead.email}</SelectItem>)}</SelectContent>
            </Select>
          </label>
          {!prefill && (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-medium">Full name<Input className="mt-1.5" value={name} onChange={event => setName(event.target.value)} /></label>
              <label className="text-sm font-medium">Email<Input className="mt-1.5" type="email" value={email} onChange={event => setEmail(event.target.value)} /></label>
            </div>
          )}
          <label className="text-sm font-medium">Service
            <Select value={service} onValueChange={value => { if (value) { setService(value); setTime('') } }} itemToStringLabel={value => { const item = serviceList.find(entry => entry.name === value); return item ? `${item.name} · ${item.duration} min` : value }}>
              <SelectTrigger className="mt-1.5 h-10 w-full"><SelectValue /></SelectTrigger>
              <SelectContent>{serviceList.filter(item => item.channels.staff).map(item => <SelectItem key={item.id} value={item.name}>{item.name} · {item.duration} min</SelectItem>)}</SelectContent>
            </Select>
          </label>
          <label className="text-sm font-medium">Date
            <Select value={date} onValueChange={value => { if (value) { setDate(value); setTime('') } }} itemToStringLabel={formatLongDate}>
              <SelectTrigger className="mt-1.5 h-10 w-full"><SelectValue /></SelectTrigger>
              <SelectContent>{upcomingDates.map(item => <SelectItem key={item} value={item}>{formatLongDate(item)}</SelectItem>)}</SelectContent>
            </Select>
          </label>
          <div>
              <div className="mb-2 flex items-center justify-between text-sm font-medium"><span>Available times</span><span className="flex items-center gap-1.5 font-normal text-muted-foreground"><Globe className="size-4" strokeWidth={1.8} />{workspace.profile.timezone}</span></div>
            {!slotsReady ? <p className="text-sm text-muted-foreground">Loading times…</p> : (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {slotChoices.map(slot => {
                const openSlot = times.includes(slot)
                return <button key={slot} disabled={!openSlot} onClick={() => setTime(slot)} className={`min-h-11 rounded-[9px] border text-sm ${!openSlot ? 'cursor-not-allowed bg-[#F4F6F5] text-[#9AA8A3] line-through' : time === slot ? 'border-primary bg-accent font-medium text-primary' : 'border-border hover:border-primary'}`}>{time === slot && <Check className="mr-1 inline size-3.5" strokeWidth={1.8} />}{formatClock(slot, timeFormat)}</button>
              })}
            </div>
            )}
          </div>
          <label className="text-sm font-medium">Internal note <span className="font-normal text-muted-foreground">(optional)</span><Textarea className="mt-1.5" value={note} onChange={event => setNote(event.target.value)} placeholder="Add a note for the team…" /></label>
          {selected && time && (
            <div className="rounded-xl bg-[#F8FAF9] p-4">
              <p className="font-medium">{selected.name} · {selected.duration} min</p>
              <p className="mt-1 text-sm text-muted-foreground">{formatLongDate(date)} · {formatRange(time, selected.duration, timeFormat)} · {workspace.profile.timezone}</p>
              <p className="mt-3 flex items-center gap-2 text-sm text-primary"><Check className="size-4" strokeWidth={1.8} />This time is available</p>
            </div>
          )}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </div>
        <div className="mt-auto flex justify-end gap-2 border-t border-border px-5 sm:px-7 py-5">
          <Button variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={busy} aria-busy={busy}>{busy ? 'Saving…' : <><Check data-icon="inline-start" strokeWidth={1.8} />Create booking</>}</Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}

export function BookingDetailSheet({ booking, onClose, onReschedule, onCancel }: { booking: Booking | null; onClose: () => void; onReschedule: () => void; onCancel: () => void }) {
  const { retryBookingSync, workspace } = useDaymark()
  return (
    <Sheet open={!!booking} onOpenChange={open => !open && onClose()}>
      <SheetContent className="flex w-full flex-col gap-0 overflow-y-auto p-0 sm:max-w-[420px]">
        <SheetHeader className="border-b border-border px-5 sm:px-7 py-6">
          <SheetTitle className="text-[21px] tracking-[-.78px]">Booking details</SheetTitle>
          <SheetDescription>Booking #{booking?.id}</SheetDescription>
        </SheetHeader>
        {booking && (
          <div className="flex flex-1 flex-col gap-6 px-5 sm:px-7 py-6">
            <div className="rounded-xl border border-border p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">{booking.service}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{booking.duration} min · {booking.location === 'Phone call' ? 'By phone' : 'In person'}</p>
                </div>
                <StatusBadge status={booking.status} />
              </div>
              <div className="mt-4 space-y-2 text-sm text-[#354943]">
                <p className="flex items-center gap-2"><CalendarDays className="size-4 text-muted-foreground" strokeWidth={1.8} />{formatLongDate(booking.date)}</p>
                <p className="flex items-center gap-2"><Clock3 className="size-4 text-muted-foreground" strokeWidth={1.8} />{formatRange(booking.time, booking.duration, workspace.profile.timeFormat)} · {workspace.profile.timezone}</p>
                <p className="flex items-center gap-2"><MapPin className="size-4 text-muted-foreground" strokeWidth={1.8} />{booking.location}</p>
              </div>
            </div>
            <div>
              <p className="mb-3 text-sm font-semibold">Customer</p>
              <div className="flex items-center gap-3">
                <Avatar name={booking.name} size={40} />
                <div className="min-w-0 flex-1"><p className="font-medium">{booking.name}</p><p className="text-sm text-muted-foreground">{booking.email}</p>{booking.phone && <p className="mt-1 flex items-center gap-2 text-sm text-muted-foreground"><Phone className="size-4" strokeWidth={1.8} />{booking.phone}</p>}</div>
              </div>
            </div>
            <div>
              <p className="mb-3 text-sm font-semibold">Booking history</p>
              <ol className="space-y-3 text-sm">
                <li>Booking confirmed · via {booking.source}</li>
                <li className="flex flex-wrap items-center justify-between gap-2">Google Calendar {!workspace.calendar.connected ? 'not connected' : booking.calendarState === 'not_required' ? 'not required' : booking.calendarSynced ? 'event created' : booking.status === 'Pending' ? 'waiting for calendar' : 'needs a retry'}{workspace.calendar.connected && !booking.calendarSynced && booking.calendarState !== 'not_required' && <Button variant="soft" size="sm" onClick={() => { void retryBookingSync(booking.id, 'calendar').catch(error => toast(error instanceof Error ? error.message : 'Could not retry Google Calendar.')) }}><RefreshCw className="size-4" strokeWidth={1.8} />Retry</Button>}</li>
                <li className="flex flex-wrap items-center justify-between gap-2">GoHighLevel {!workspace.crm.connected ? 'not connected' : booking.crmState === 'not_required' ? 'not required' : booking.crmSynced ? 'lead and appointment synced' : 'sync failed'}{workspace.crm.connected && !booking.crmSynced && booking.crmState !== 'not_required' && <Button variant="soft" size="sm" onClick={() => { void retryBookingSync(booking.id, 'crm').catch(error => toast(error instanceof Error ? error.message : 'Could not retry GoHighLevel.')) }}><RefreshCw className="size-4" strokeWidth={1.8} />Retry</Button>}</li>
              </ol>
            </div>
            {booking.answers && booking.answers.length > 0 && (
              <div>
                <p className="mb-3 text-sm font-semibold">Booking answers</p>
                <dl className="space-y-2 text-sm">
                  {booking.answers.map(answer => (
                    <div key={answer.fieldId} className="flex flex-col gap-0.5 sm:flex-row sm:justify-between sm:gap-4">
                      <dt className="text-muted-foreground">{answer.label}</dt>
                      <dd className="break-words sm:text-right">{Array.isArray(answer.value) ? answer.value.join(', ') : typeof answer.value === 'boolean' ? (answer.value ? 'Yes' : 'No') : String(answer.value)}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
            <div>
              <p className="mb-2 text-sm font-semibold">Internal note</p>
              <p className="text-sm text-muted-foreground">{booking.note || 'No notes yet.'}</p>
            </div>
          </div>
        )}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border px-5 py-5 sm:px-7">
          <Button variant="ghost" className="text-destructive" onClick={onCancel} disabled={booking?.status === 'Cancelled' || booking?.status === 'Completed' || booking?.status === 'No-show'}>Cancel booking</Button>
          <div className="flex flex-wrap gap-2">
            {booking?.status === 'Confirmed' && <Button variant="secondary" onClick={() => { void fetch('/api/app/mutate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'complete_booking', workspaceId: workspace.id, bookingId: booking.id }) }).then(() => window.location.reload()) }}>Mark completed</Button>}
            {booking?.status === 'Confirmed' && <Button variant="secondary" onClick={() => { void fetch('/api/app/mutate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'no_show_booking', workspaceId: workspace.id, bookingId: booking.id }) }).then(() => window.location.reload()) }}>Mark no-show</Button>}
            <Button onClick={onReschedule} disabled={booking?.status === 'Cancelled' || booking?.status === 'Completed' || booking?.status === 'No-show'}>Reschedule</Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}

export function RescheduleSheet({ booking, open, onOpenChange }: { booking: Booking | null; open: boolean; onOpenChange: (open: boolean) => void }) {
  const { availability, getAvailableTimes, timesReady, rescheduleBooking, today, workspace } = useDaymark()
  const timeFormat = workspace.profile.timeFormat
  const upcomingDates = upcomingFrom(today)
  const [date, setDate] = React.useState(booking?.date ?? today)
  const [time, setTime] = React.useState('')
  const [reason, setReason] = React.useState('Customer request')
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState('')
  const times = booking ? getAvailableTimes(date, booking.service, booking.id) : []
  const slotsReady = booking ? timesReady(date, booking.service, booking.id) : true
  const slotChoices = booking ? daySlots(availability, date, booking.duration) : []

  React.useEffect(() => {
    if (open && booking) {
      setDate(booking.date)
      setTime('')
      setError('')
    }
    // Reset only when the sheet opens for a booking, not on later workspace refreshes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, booking?.id])

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col gap-0 overflow-y-auto p-0 sm:max-w-[420px]">
        <SheetHeader className="border-b border-border px-5 sm:px-7 py-6">
          <SheetTitle className="text-[21px] tracking-[-.78px]">Reschedule booking</SheetTitle>
          <SheetDescription>{booking ? `${booking.name} · ${booking.service}` : ''}</SheetDescription>
        </SheetHeader>
        {booking && (
          <div className="flex flex-1 flex-col gap-5 px-5 sm:px-7 py-6">
            <div className="rounded-xl bg-[#F8FAF9] p-4">
              <p className="text-[11px] font-semibold uppercase tracking-[1.1px] text-muted-foreground">Current appointment</p>
              <p className="mt-2 font-medium">{booking.service} · {booking.duration} min</p>
              <p className="mt-1 text-sm text-muted-foreground">{formatLongDate(booking.date)} · {formatRange(booking.time, booking.duration, timeFormat)} GMT</p>
            </div>
            <label className="text-sm font-medium">Date
              <Select value={date} onValueChange={value => { if (value) { setDate(value); setTime('') } }} itemToStringLabel={formatLongDate}>
                <SelectTrigger className="mt-1.5 h-10 w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{(upcomingDates.includes(booking.date) ? upcomingDates : [booking.date, ...upcomingDates]).map(item => <SelectItem key={item} value={item}>{formatLongDate(item)}</SelectItem>)}</SelectContent>
              </Select>
            </label>
            <div>
              <div className="mb-2 flex items-center justify-between text-sm font-medium"><span>Available times</span><span className="text-muted-foreground">{workspace.profile.timezone}</span></div>
              {!slotsReady ? <p className="text-sm text-muted-foreground">Loading times…</p> : (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {slotChoices.map(slot => {
                  const openSlot = times.includes(slot)
                  return <button key={slot} disabled={!openSlot} onClick={() => setTime(slot)} className={`min-h-11 rounded-[9px] border text-sm ${!openSlot ? 'bg-[#F4F6F5] text-[#9AA8A3] line-through' : time === slot ? 'border-primary bg-accent text-primary' : 'border-border'}`}>{time === slot && <Check className="mr-1 inline size-3.5" />}{formatClock(slot, timeFormat)}</button>
                })}
              </div>
              )}
              {time && <p className="mt-3 flex items-center gap-2 text-sm text-primary"><Check className="size-4" />This time is available</p>}
            </div>
            <label className="text-sm font-medium">Reason for change
              <Select value={reason} onValueChange={value => value && setReason(value)}>
                <SelectTrigger className="mt-1.5 h-10 w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Customer request">Customer request</SelectItem>
                  <SelectItem value="Staff availability">Staff availability</SelectItem>
                  <SelectItem value="Other">Other</SelectItem>
                </SelectContent>
              </Select>
            </label>
            <p className="rounded-xl bg-[#F0F7F4] p-4 text-sm text-[#355D50]">The calendar and GoHighLevel will reflect the new time after you save.</p>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          </div>
        )}
        <div className="mt-auto flex justify-end gap-2 border-t border-border px-5 sm:px-7 py-5">
          <Button variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button disabled={!time || busy} aria-busy={busy} onClick={async () => {
            if (!booking || !time) return
            setBusy(true)
            try {
              await rescheduleBooking(booking.id, date, time, reason)
              toast('Booking rescheduled')
              onOpenChange(false)
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Could not save the new time.')
            } finally {
              setBusy(false)
            }
          }}>{busy ? 'Saving…' : 'Save new time'}</Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}

export function CancelBookingDialog({ booking, open, onOpenChange }: { booking: Booking | null; open: boolean; onOpenChange: (open: boolean) => void }) {
  const { cancelBooking, workspace } = useDaymark()
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[440px] rounded-[18px] p-7" showCloseButton>
        <DialogHeader>
          <DialogTitle className="text-[21px]">Cancel this booking?</DialogTitle>
          <DialogDescription>This will release the time for other customers and update the calendar and GoHighLevel.</DialogDescription>
        </DialogHeader>
        {booking && (
          <div className="rounded-xl bg-[#F8FAF9] p-4">
            <div className="flex items-center gap-3"><Avatar name={booking.name} /><div><p className="font-medium">{booking.name}</p><p className="text-sm text-muted-foreground">{booking.service} · {booking.duration} minutes</p></div></div>
            <p className="mt-3 text-sm text-muted-foreground">{formatLongDate(booking.date)} · {formatRange(booking.time, booking.duration, workspace.profile.timeFormat)} · {workspace.profile.timezone}</p>
          </div>
        )}
        <DialogFooter className="border-0 bg-transparent p-0">
          <Button variant="secondary" onClick={() => onOpenChange(false)}>Keep booking</Button>
          <Button variant="destructive" onClick={async () => { if (!booking) return; try { await cancelBooking(booking.id); toast('Booking cancelled'); onOpenChange(false) } catch (error) { toast(error instanceof Error ? error.message : 'Could not cancel this booking.') } }}>Cancel booking</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
