'use client'

import * as React from 'react'
import { CalendarDays, List, Plus, Search, SlidersHorizontal } from 'lucide-react'
import { BookingsCalendar } from '@/components/bookings-calendar'
import { Avatar, ServiceDot, SourceLabel, StatusBadge } from '@/components/status'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useDaymark } from '@/lib/daymark-store'
import { type Booking } from '@/lib/daymark-types'
import { formatRange, relativeDayLabel } from '@/lib/format'

export function BookingsWorkspace({ bookings, onNew, onOpen, initialView = 'List' }: { bookings: Booking[]; onNew: () => void; onOpen: (booking: Booking) => void; initialView?: 'List' | 'Calendar' }) {
  const { serviceList, today, workspace } = useDaymark()
  const [query, setQuery] = React.useState('')
  const [when, setWhen] = React.useState('Upcoming')
  const [service, setService] = React.useState('all')
  const [channel, setChannel] = React.useState('all')
  const [view, setView] = React.useState<'List' | 'Calendar'>(initialView)
  const [calendarView, setCalendarView] = React.useState<'Week' | 'Month'>('Week')
  const [page, setPage] = React.useState(1)

  React.useEffect(() => { setView(initialView) }, [initialView])
  React.useEffect(() => {
    if (service !== 'all' && !serviceList.some(item => item.name === service)) setService('all')
  }, [service, serviceList])

  const filtered = bookings.filter(booking => {
    const matchesQuery = `${booking.name} ${booking.email} ${booking.service}`.toLowerCase().includes(query.toLowerCase())
    const matchesService = service === 'all' || booking.service === service
    const matchesChannel = channel === 'all' || booking.source === channel
    const upcoming = booking.status === 'Confirmed' && booking.date >= today
    const matchesWhen = when === 'All' || (when === 'Upcoming' && upcoming) || (when === 'Cancelled' && booking.status === 'Cancelled')
    return matchesQuery && matchesService && matchesChannel && matchesWhen
  }).sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))

  const pageSize = 8
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const rows = filtered.slice((page - 1) * pageSize, page * pageSize)

  return (
    <>
      <div className="mb-5 flex flex-col gap-3 sm:mb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="page-title">Bookings</h1>
          <p className="mt-1 text-muted-foreground">Manage appointments across all booking channels.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-[10px] bg-[#E9EEEB] p-1">
            <button className={`flex min-h-11 items-center gap-1.5 rounded-[7px] px-3 text-[13px] lg:min-h-8 ${view === 'List' ? 'bg-white font-semibold shadow-sm' : 'text-muted-foreground'}`} onClick={() => setView('List')}><List className="size-4" strokeWidth={1.8} />List</button>
            <button className={`flex min-h-11 items-center gap-1.5 rounded-[7px] px-3 text-[13px] lg:min-h-8 ${view === 'Calendar' ? 'bg-white font-semibold shadow-sm' : 'text-muted-foreground'}`} onClick={() => setView('Calendar')}><CalendarDays className="size-4" strokeWidth={1.8} />Calendar</button>
          </div>
          <Button onClick={onNew}><Plus data-icon="inline-start" strokeWidth={1.8} /><span className="hidden sm:inline">New booking</span><span className="sm:hidden">New</span></Button>
        </div>
      </div>
      {view === 'List' ? (
        <section className="panel overflow-hidden">
          <div className="grid gap-3 border-b border-border p-4">
            <div className="relative min-w-0"><Search className="absolute left-3 top-3 size-4 text-muted-foreground" strokeWidth={1.8} /><Input className="pl-9" value={query} onChange={event => { setQuery(event.target.value); setPage(1) }} placeholder="Search bookings…" aria-label="Search bookings" /></div>
            <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
              <Select value={when} onValueChange={value => { if (value) { setWhen(value); setPage(1) } }}><SelectTrigger className="h-10 w-full sm:w-[140px]"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="Upcoming">Upcoming</SelectItem><SelectItem value="All">All</SelectItem><SelectItem value="Cancelled">Cancelled</SelectItem></SelectContent></Select>
              <Select value={service} onValueChange={value => { if (value) { setService(value); setPage(1) } }} itemToStringLabel={value => value === 'all' ? 'All services' : value}><SelectTrigger className="h-10 w-full sm:w-[150px]"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All services</SelectItem>{serviceList.map(item => <SelectItem key={item.id} value={item.name}>{item.name}</SelectItem>)}</SelectContent></Select>
              <Select value={channel} onValueChange={value => { if (value) { setChannel(value); setPage(1) } }} itemToStringLabel={value => value === 'all' ? 'All channels' : value}><SelectTrigger className="h-10 w-full sm:w-[150px]"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All channels</SelectItem><SelectItem value="Website">Website</SelectItem><SelectItem value="AI agent">AI agent</SelectItem><SelectItem value="Manual">Manual</SelectItem><SelectItem value="Unknown">Unknown</SelectItem></SelectContent></Select>
              <Button variant="secondary" className="w-full sm:w-auto" onClick={() => { setQuery(''); setWhen('Upcoming'); setService('all'); setChannel('all'); setPage(1) }}><SlidersHorizontal data-icon="inline-start" strokeWidth={1.8} />Filters</Button>
            </div>
          </div>
          {rows.length === 0 ? (
            <div className="flex min-h-64 flex-col items-center justify-center px-6 text-center">
              <h2 className="font-semibold">{bookings.length === 0 ? 'No bookings yet' : 'No bookings match these filters'}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{bookings.length === 0 ? 'New appointments from your website, AI agents and staff will appear here.' : 'Try another search or clear the filters.'}</p>
              {bookings.length > 0 && <Button variant="secondary" className="mt-4" onClick={() => { setQuery(''); setWhen('Upcoming'); setService('all'); setChannel('all') }}>Clear filters</Button>}
            </div>
          ) : (
            <>
              <div className="hidden grid-cols-[1.1fr_1.2fr_1fr_.9fr_.8fr_24px] bg-[#F8FAF9] px-6 py-3 text-[12.5px] text-muted-foreground md:grid">
                <span>Date and time</span><span>Customer</span><span>Service</span><span>Booked via</span><span>Status</span><span />
              </div>
              {rows.map(booking => (
                <button key={booking.id} onClick={() => onOpen(booking)} className="flex w-full flex-col gap-2 border-t border-[#EBEFED] px-4 py-3 text-left hover:bg-muted/40 md:grid md:h-[68px] md:grid-cols-[1.1fr_1.2fr_1fr_.9fr_.8fr_24px] md:items-center md:px-6 md:py-0">
                  <span className="flex items-center gap-3">
                    <span className="flex size-11 flex-col items-center justify-center rounded-lg bg-accent text-[11px] font-semibold text-primary"><span>{new Date(`${booking.date}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short' }).toUpperCase()}</span><span className="text-base leading-none">{booking.date.slice(-2)}</span></span>
                    <span><span className="block font-medium">{relativeDayLabel(booking.date, today)}</span><span className="num text-sm text-muted-foreground">{formatRange(booking.time, booking.duration, workspace.profile.timeFormat)}</span></span>
                  </span>
                  <span className="flex items-center gap-2.5 font-medium"><Avatar name={booking.name} />{booking.name}</span>
                  <ServiceDot service={booking.service} />
                  <SourceLabel source={booking.source} />
                  <StatusBadge status={booking.status} />
                </button>
              ))}
              <div className="flex flex-col gap-3 border-t border-[#EBEFED] px-4 py-3 text-sm text-muted-foreground sm:h-16 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-0">
                <span>Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, filtered.length)} of {filtered.length} {when.toLowerCase()} bookings</span>
                <div className="flex items-center gap-1 overflow-x-auto">
                  <Button variant="icon" size="icon" aria-label="Previous page" disabled={page === 1} onClick={() => setPage(value => value - 1)}>‹</Button>
                  {Array.from({ length: pages }, (_, index) => <button key={index} onClick={() => setPage(index + 1)} className={`grid size-[30px] shrink-0 place-items-center rounded-[7px] text-[13px] ${page === index + 1 ? 'bg-accent font-semibold text-primary' : ''}`}>{index + 1}</button>)}
                  <Button variant="icon" size="icon" aria-label="Next page" disabled={page === pages} onClick={() => setPage(value => value + 1)}>›</Button>
                </div>
              </div>
            </>
          )}
        </section>
      ) : (
        <BookingsCalendar bookings={bookings.filter(booking => (service === 'all' || booking.service === service) && (channel === 'all' || booking.source === channel) && `${booking.name} ${booking.email} ${booking.service}`.toLowerCase().includes(query.toLowerCase()))} onOpen={onOpen} view={calendarView} onViewChange={setCalendarView} />
      )}
    </>
  )
}
