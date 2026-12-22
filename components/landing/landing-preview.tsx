'use client'

import * as React from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, Globe, LayoutGrid, List, Plus, UsersRound, Waypoints, X } from 'lucide-react'
import { DaymarkMark, WillowMark } from '@/components/brand'
import { Avatar, ServiceDot, SourceLabel, StatusBadge } from '@/components/status'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useLandingDemo } from '@/components/landing/landing-demo-provider'
import { addMinutes, toMinutes } from '@/lib/availability'
import { landingServices, weekDates } from '@/lib/landing-demo'
import { formatLongDate, formatRange, formatShortDate } from '@/lib/format'
import type { Booking } from '@/lib/daymark-types'

const serviceStyle: Record<string, string> = {
  'Nursery tour': 'border-l-[#279271] bg-[#E5F4ED] text-[#08715A]',
  'Parent call': 'border-l-[#9781DB] bg-[#F0ECFC] text-[#6550B9]',
  'Settling-in visit': 'border-l-[#E09B51] bg-[#FFF0DF] text-[#9B4F09]',
}

const startHour = 9
const endHour = 17
const hourHeight = 56

export function LandingPreview() {
  const demo = useLandingDemo()
  const services = landingServices()
  const filter = demo.filter
  const dates = weekDates(demo.weekOffset)
  const confirmed = demo.state.bookings.filter(booking => booking.status === 'Confirmed' && (!filter || booking.service === filter))
  const weekBookings = confirmed.filter(booking => dates.includes(booking.date)).sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`))
  const liveSelected = demo.openBookingId ? demo.state.bookings.find(booking => booking.id === demo.openBookingId) ?? null : null
  const leadRows = demo.state.leads.filter(lead => !filter || lead.service === filter)
  const rangeLabel = `${Number(dates[0].slice(-2))}–${Number(dates[4].slice(-2))} January 2027`

  const goToday = () => {
    demo.setWeekOffset(0)
    demo.setSelectedDate('2027-01-19')
  }

  const shiftWeek = (delta: number) => {
    const nextOffset = Math.max(-1, Math.min(1, demo.weekOffset + delta))
    const currentDates = weekDates(demo.weekOffset)
    const nextDates = weekDates(nextOffset)
    const weekday = Math.max(0, currentDates.indexOf(demo.selectedDate))
    demo.setWeekOffset(nextOffset)
    demo.setSelectedDate(nextDates[weekday] ?? nextDates[0])
  }

  return (
    <section className="landing-preview" aria-label="Willow Nursery demo workspace">
      <aside className="landing-rail">
        <div className="mb-5 ml-1 flex items-center gap-2">
          <DaymarkMark className="size-7" />
          <span className="text-[20px] font-bold tracking-[-1.1px]">Daymark</span>
        </div>
        <div className="mb-5 flex items-center gap-2 rounded-[11px] border border-[#DFe8E2] bg-white px-2 py-2">
          <WillowMark className="size-8" />
          <div>
            <p className="text-[13px] font-semibold">Willow Nursery</p>
            <p className="text-[12px] text-[#60716c]">Manchester</p>
          </div>
        </div>
        <p className="mb-2 ml-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#70857b]">Workspace</p>
        <div className="grid gap-1" aria-label="Workspace sections">
          {([
            ['overview', 'Overview', LayoutGrid],
            ['bookings', 'Bookings', CalendarDays],
            ['leads', 'Leads', UsersRound],
          ] as const).map(([id, label, Icon]) => (
            <button key={id} type="button" aria-pressed={demo.previewPage === id} onClick={() => demo.setPreviewPage(id)} className={`flex min-h-10 items-center gap-2 rounded-[9px] px-3 text-left text-[13px] ${demo.previewPage === id ? 'bg-[#E5F4ED] font-semibold text-[#096550]' : 'text-[#455e55] hover:bg-[#eff3f0]'}`}>
              <Icon className="size-4" strokeWidth={1.8} />
              {label}
            </button>
          ))}
        </div>
        <p className="mb-2 ml-2 mt-5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#70857b]">Services</p>
        <div className="grid gap-1">
          {services.map(service => (
            <button key={service.id} type="button" aria-pressed={filter === service.name} onClick={() => demo.setFilter(filter === service.name ? null : service.name)} className={`flex min-h-9 items-center gap-2 rounded-[9px] px-3 text-left text-[13px] ${filter === service.name ? 'bg-[#E5F4ED] font-semibold text-[#096550]' : 'text-[#455e55] hover:bg-[#eff3f0]'}`}>
              <i className="size-2 rounded-full" style={{ background: service.colour }} />
              {service.name}
              {filter === service.name && <X className="ml-auto size-3.5" strokeWidth={1.8} />}
            </button>
          ))}
        </div>
      </aside>
      <div className="flex min-h-0 min-w-0 flex-col p-5 max-[980px]:p-4">
        <div className="landing-preview-tabs" aria-label="Workspace sections">
          {(['overview', 'bookings', 'leads'] as const).map(id => (
            <button key={id} type="button" aria-pressed={demo.previewPage === id} onClick={() => demo.setPreviewPage(id)}>{id[0].toUpperCase() + id.slice(1)}</button>
          ))}
        </div>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[24px] font-semibold tracking-[-0.05em]">{demo.previewPage === 'overview' ? 'Overview' : demo.previewPage === 'leads' ? 'Leads' : 'Bookings'}</h2>
          <div className="flex flex-wrap items-center gap-2">
            {demo.previewPage === 'bookings' && (
              <div className="flex rounded-[10px] bg-[#E9EEEB] p-1" aria-label="Bookings view">
                <button type="button" aria-pressed={demo.calendarView === 'list'} onClick={() => demo.setCalendarView('list')} className={`flex h-8 min-h-8 items-center gap-1.5 rounded-[7px] px-3 text-[13px] ${demo.calendarView === 'list' ? 'bg-white font-semibold shadow-sm' : 'text-[#60716c]'}`}><List className="size-4" strokeWidth={1.8} />List</button>
                <button type="button" aria-pressed={demo.calendarView === 'calendar'} onClick={() => demo.setCalendarView('calendar')} className={`flex h-8 min-h-8 items-center gap-1.5 rounded-[7px] px-3 text-[13px] ${demo.calendarView === 'calendar' ? 'bg-white font-semibold shadow-sm' : 'text-[#60716c]'}`}><CalendarDays className="size-4" strokeWidth={1.8} />Calendar</button>
              </div>
            )}
            <button type="button" onClick={() => { demo.resetBookingForm(); demo.setWidgetOpen(true) }} className="inline-flex h-10 min-h-10 items-center gap-1.5 rounded-[9px] bg-[#096550] px-3 text-[13px] font-semibold text-white hover:bg-[#074C3D]">
              <Plus className="size-4" strokeWidth={1.8} />
              New booking
            </button>
          </div>
        </div>
        {demo.previewPage === 'overview' && (
          <div className="min-h-0 overflow-auto">
            <div className="mb-4 grid grid-cols-3 gap-2">
              {[
                ['Total', confirmed.length],
                ['Website', confirmed.filter(booking => booking.source === 'Website').length],
                ['AI agent', confirmed.filter(booking => booking.source === 'AI agent').length],
              ].map(([label, value]) => (
                <div key={String(label)} className="rounded-[11px] border border-[#DFe8E2] px-3 py-3">
                  <p className="text-[13px] text-[#60716c]">{label}</p>
                  <p className="text-[24px] font-semibold tracking-[-0.05em]">{value}</p>
                </div>
              ))}
            </div>
            <h3 className="mb-2 text-[15px] font-semibold">This week’s bookings</h3>
            <BookingTable rows={weekBookings} onOpen={booking => demo.setOpenBookingId(booking.id)} highlightedId={demo.highlightedId} />
          </div>
        )}
        {demo.previewPage === 'leads' && (
          <div className="min-h-0 overflow-auto">
            <LeadTable leads={leadRows} highlightedId={demo.highlightedLeadId} />
          </div>
        )}
        {demo.previewPage === 'bookings' && demo.calendarView === 'list' && (
          <div className="min-h-0 overflow-auto">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <button type="button" onClick={goToday} className="h-9 min-h-9 rounded-[8px] border border-[#DFe8E2] bg-white px-3 text-[13px] font-medium">Today</button>
              <button type="button" aria-label="Previous week" disabled={demo.weekOffset <= -1} onClick={() => shiftWeek(-1)} className="grid size-9 min-h-9 min-w-9 place-items-center rounded-[8px] hover:bg-[#eff3f0] disabled:opacity-30"><ChevronLeft className="size-4" strokeWidth={1.8} /></button>
              <button type="button" aria-label="Next week" disabled={demo.weekOffset >= 1} onClick={() => shiftWeek(1)} className="grid size-9 min-h-9 min-w-9 place-items-center rounded-[8px] hover:bg-[#eff3f0] disabled:opacity-30"><ChevronRight className="size-4" strokeWidth={1.8} /></button>
              <strong className="text-[15px]">{rangeLabel}</strong>
            </div>
            <BookingTable rows={weekBookings} onOpen={booking => demo.setOpenBookingId(booking.id)} highlightedId={demo.highlightedId} />
          </div>
        )}
        {demo.previewPage === 'bookings' && demo.calendarView === 'calendar' && (
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <button type="button" onClick={goToday} className="h-9 min-h-9 rounded-[8px] border border-[#DFe8E2] bg-white px-3 text-[13px] font-medium">Today</button>
              <button type="button" aria-label="Previous week" disabled={demo.weekOffset <= -1} onClick={() => shiftWeek(-1)} className="grid size-9 min-h-9 min-w-9 place-items-center rounded-[8px] hover:bg-[#eff3f0] disabled:opacity-30"><ChevronLeft className="size-4" strokeWidth={1.8} /></button>
              <button type="button" aria-label="Next week" disabled={demo.weekOffset >= 1} onClick={() => shiftWeek(1)} className="grid size-9 min-h-9 min-w-9 place-items-center rounded-[8px] hover:bg-[#eff3f0] disabled:opacity-30"><ChevronRight className="size-4" strokeWidth={1.8} /></button>
              <strong className="text-[15px]">{rangeLabel}</strong>
              <span className="ml-auto flex items-center gap-1.5 text-[13px] text-[#60716c]"><Globe className="size-3.5" strokeWidth={1.8} />London (GMT)</span>
            </div>
            <div className="landing-week-grid overflow-hidden rounded-[12px] border border-[#DFe8E2]">
              <div className="grid grid-cols-[52px_repeat(5,minmax(0,1fr))] border-b border-[#DFe8E2] bg-[#fbfcfb]">
                <div className="flex h-12 items-center justify-center text-[12px] text-[#60716c]">GMT</div>
                {dates.map(date => {
                  const selected = date === '2027-01-19' && demo.weekOffset === 0
                  return (
                    <div key={date} className={`flex h-12 items-center justify-center gap-1.5 border-l border-[#DFe8E2] text-[13px] ${selected ? 'bg-[#f5fbf7] text-[#096550]' : ''}`}>
                      <span>{formatShortDate(date).slice(0, 3)}</span>
                      <span className={`grid size-7 place-items-center rounded-full font-semibold ${selected ? 'bg-[#096550] text-white' : ''}`}>{Number(date.slice(-2))}</span>
                    </div>
                  )
                })}
              </div>
              <div className="grid grid-cols-[52px_repeat(5,minmax(0,1fr))] overflow-hidden pb-3">
                <div className="relative" style={{ height: (endHour - startHour) * hourHeight }}>
                  {Array.from({ length: endHour - startHour + 1 }, (_, index) => (
                    <div key={index} className="absolute right-2 text-[11px] text-[#60716c]" style={{ top: index * hourHeight - 6 }}>{`${String(startHour + index).padStart(2, '0')}:00`}</div>
                  ))}
                </div>
                {dates.map(date => (
                  <div key={date} className={`relative border-l border-[#E8EEEA] ${date === '2027-01-19' && demo.weekOffset === 0 ? 'bg-[#f8fbf9]' : ''}`} style={{ height: (endHour - startHour) * hourHeight }}>
                    {Array.from({ length: endHour - startHour }, (_, index) => <div key={index} className="absolute inset-x-0 border-t border-[#E8EDEA]" style={{ top: index * hourHeight }} />)}
                    {confirmed.filter(booking => booking.date === date && toMinutes(booking.time) < endHour * 60 && toMinutes(booking.time) >= startHour * 60).map(booking => {
                      const top = ((toMinutes(booking.time) - startHour * 60) / 60) * hourHeight
                      const height = Math.max((booking.duration / 60) * hourHeight - 4, 26)
                      return (
                        <button
                          key={booking.id}
                          type="button"
                          onClick={() => demo.setOpenBookingId(booking.id)}
                          aria-label={`${booking.service} with ${booking.name}, ${formatShortDate(booking.date)} ${formatRange(booking.time, booking.duration)}, ${booking.source === 'AI agent' ? 'booked via AI agent' : `booked via ${booking.source.toLowerCase()}`}`}
                          className={`absolute left-1 right-1 z-10 overflow-hidden rounded-md border-l-[3px] px-1.5 py-1 text-left text-[12px] font-medium ${serviceStyle[booking.service] ?? serviceStyle['Nursery tour']} ${demo.highlightedId === booking.id ? 'ring-2 ring-[#096550] ring-offset-1' : ''}`}
                          style={{ top, height }}
                        >
                          <span className="block truncate">{booking.service}</span>
                          {height > 40 && <span className="block truncate font-normal">{booking.time} – {addMinutes(booking.time, booking.duration)}</span>}
                          {booking.source === 'AI agent' && <Waypoints className="absolute right-1 bottom-1 size-3" strokeWidth={1.8} aria-hidden="true" />}
                        </button>
                      )
                    })}
                  </div>
                ))}
              </div>
            </div>
            <div className="landing-agenda min-h-0 flex-1 flex-col">
              <div className="mb-3 flex justify-between gap-1.5">
                {dates.map(date => (
                  <button key={date} type="button" aria-pressed={demo.selectedDate === date} onClick={() => demo.setSelectedDate(date)} className={`flex min-h-14 flex-1 flex-col items-center justify-center rounded-[10px] text-[12px] ${demo.selectedDate === date ? 'bg-[#096550] text-white' : 'bg-[#f4f7f5]'}`}>
                    <span>{formatShortDate(date).slice(0, 3)}</span>
                    <b>{Number(date.slice(-2))}</b>
                  </button>
                ))}
              </div>
              <div className="grid max-h-[280px] gap-2 overflow-auto">
                {confirmed.filter(booking => booking.date === demo.selectedDate).sort((a, b) => a.time.localeCompare(b.time)).map(booking => (
                  <button key={booking.id} type="button" onClick={() => demo.setOpenBookingId(booking.id)} aria-label={`${booking.service} with ${booking.name}, ${booking.time}, ${booking.source === 'AI agent' ? 'booked via AI agent' : `booked via ${booking.source.toLowerCase()}`}`} className={`flex min-h-14 items-start gap-3 rounded-xl border-l-[3px] px-3 py-3 text-left ${serviceStyle[booking.service] ?? serviceStyle['Nursery tour']} ${demo.highlightedId === booking.id ? 'ring-2 ring-[#096550]' : ''}`}>
                    <span className="w-12 shrink-0 text-sm font-semibold">{booking.time}</span>
                    <span><span className="block font-semibold">{booking.service}</span><span className="text-sm opacity-80">{booking.name} · {booking.duration} min · {booking.source}</span></span>
                    {booking.source === 'AI agent' && <Waypoints className="ml-auto size-4" strokeWidth={1.8} aria-hidden="true" />}
                  </button>
                ))}
                {confirmed.filter(booking => booking.date === demo.selectedDate).length === 0 && <p className="rounded-xl bg-[#f4f7f5] px-4 py-8 text-center text-sm text-[#60716c]">No bookings on this day.</p>}
              </div>
            </div>
          </div>
        )}
      </div>
      <Dialog open={Boolean(liveSelected)} onOpenChange={open => { if (!open) demo.setOpenBookingId(null) }}>
        <DialogContent className="dm-landing max-w-[min(92vw,29rem)] rounded-[20px] p-6 sm:max-w-[29rem]" showCloseButton>
          {liveSelected && (
            <>
              <DialogHeader>
                <DialogTitle className="text-[22px] tracking-[-0.04em]">{liveSelected.service}</DialogTitle>
                <DialogDescription>Sample appointment from the Willow Nursery preview.</DialogDescription>
              </DialogHeader>
              <div className="mt-2 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 font-medium"><Avatar name={liveSelected.name} />{liveSelected.name}</div>
                <StatusBadge status={liveSelected.status} />
              </div>
              <div className="mt-4 grid gap-2 rounded-2xl bg-[#f5f8f6] p-4 text-[14px]">
                <p>{formatLongDate(liveSelected.date)}</p>
                <p>{formatRange(liveSelected.time, liveSelected.duration)} GMT</p>
                <p>{liveSelected.location}</p>
                <p className="flex items-center gap-2"><SourceLabel source={liveSelected.source} /><span className="sr-only">{liveSelected.source === 'AI agent' ? 'Booked via AI agent' : `Booked via ${liveSelected.source}`}</span></p>
              </div>
              <p className="mt-3 text-[13px] text-[#096550]">Calendar and contact updated in this demo.</p>
              <div className="mt-4 flex items-center justify-between gap-3">
                {demo.state.demoBookingIds.includes(liveSelected.id) ? (
                  <button type="button" className="min-h-11 text-[14px] font-medium text-[#9a332a]" onClick={() => { demo.undoBooking(liveSelected.id); demo.setOpenBookingId(null) }}>Undo demo booking</button>
                ) : <span />}
                <button type="button" className="landing-cta primary h-11 min-h-11" onClick={() => demo.setOpenBookingId(null)}>Done</button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  )
}

function BookingTable({ rows, onOpen, highlightedId }: { rows: Booking[]; onOpen: (booking: Booking) => void; highlightedId: string | null }) {
  if (rows.length === 0) return <p className="rounded-xl border border-[#DFe8E2] px-4 py-10 text-center text-sm text-[#60716c]">No appointments match this service.</p>
  return (
    <div className="overflow-hidden rounded-[13px] border border-[#DFe8E2]">
      <div className="hidden grid-cols-[1.2fr_1fr_1fr_.8fr] bg-[#f7f9f8] px-4 py-2 text-[12px] text-[#60716c] md:grid">
        <span>Customer</span><span>Appointment</span><span>Service</span><span>Booked via</span>
      </div>
      {rows.map(booking => (
        <button key={booking.id} type="button" onClick={() => onOpen(booking)} className={`grid w-full gap-2 border-t border-[#ecf1ee] px-4 py-3 text-left hover:bg-[#f7faf9] md:grid-cols-[1.2fr_1fr_1fr_.8fr] md:items-center ${highlightedId === booking.id ? 'bg-[#E5F4ED]' : ''}`}>
          <span className="flex items-center gap-2 font-medium"><Avatar name={booking.name} size={28} />{booking.name}</span>
          <span className="text-[13px]">{formatShortDate(booking.date)} · {booking.time}</span>
          <ServiceDot service={booking.service} />
          <span className="inline-flex items-center gap-1">
            <SourceLabel source={booking.source} />
            {booking.source === 'AI agent' && <span className="sr-only">Booked via AI agent</span>}
          </span>
        </button>
      ))}
    </div>
  )
}

function LeadTable({ leads, highlightedId }: { leads: ReturnType<typeof useLandingDemo>['state']['leads']; highlightedId: string | null }) {
  const rows = leads
  const highlightedRef = React.useRef<HTMLButtonElement | null>(null)

  React.useEffect(() => {
    highlightedRef.current?.focus({ preventScroll: true })
    highlightedRef.current?.scrollIntoView({ block: 'nearest' })
  }, [highlightedId])

  return (
    <div className="overflow-hidden rounded-[13px] border border-[#DFe8E2]">
      <div className="hidden grid-cols-[1.2fr_1fr_.7fr_.8fr] bg-[#f7f9f8] px-4 py-2 text-[12px] text-[#60716c] md:grid">
        <span>Contact</span><span>Service</span><span>Stage</span><span>Source</span>
      </div>
      {rows.length === 0 && <p className="border-t border-[#ecf1ee] px-4 py-10 text-center text-sm text-[#60716c]">No leads match this service.</p>}
      {rows.map(lead => (
        <button
          key={lead.id}
          ref={highlightedId === lead.id ? highlightedRef : undefined}
          type="button"
          className={`grid w-full gap-2 border-t border-[#ecf1ee] px-4 py-3 text-left md:grid-cols-[1.2fr_1fr_.7fr_.8fr] md:items-center ${highlightedId === lead.id ? 'bg-[#E5F4ED] ring-2 ring-inset ring-[#096550]' : ''}`}
          aria-label={`${lead.name}, ${lead.service ?? 'no service'}, ${lead.source === 'AI agent' ? 'booked via AI agent' : `source ${lead.source}`}`}
        >
          <span className="flex items-center gap-2 font-medium"><Avatar name={lead.name} size={28} />{lead.name}</span>
          <span className="text-[13px]">{lead.service ?? '—'}</span>
          <StatusBadge status={lead.status} />
          <span className="inline-flex items-center gap-1">
            <SourceLabel source={lead.source} />
            {lead.source === 'AI agent' && <span className="sr-only">Booked via AI agent</span>}
          </span>
        </button>
      ))}
    </div>
  )
}
