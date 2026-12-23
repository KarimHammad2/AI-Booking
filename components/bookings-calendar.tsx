'use client'

import * as React from 'react'
import { addDays, addMonths, format, isSameDay, startOfMonth, startOfWeek, subMonths } from 'date-fns'
import { CalendarDays, ChevronLeft, ChevronRight, List } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { isDateClosed, toMinutes } from '@/lib/availability'
import { useDaymark } from '@/lib/daymark-store'
import type { Booking } from '@/lib/daymark-types'
import { formatClock, formatRange } from '@/lib/format'

type Props = {
  bookings: Booking[]
  onOpen: (booking: Booking) => void
  view: 'Week' | 'Month'
  onViewChange: (view: 'Week' | 'Month') => void
}

const startHour = 9
const endHour = 17
const hourHeight = 72
const knownStyle: Record<string, string> = {
  'Nursery tour': 'border-l-[#279271] bg-[#E5F4ED] text-[#08715A]',
  'Parent call': 'border-l-[#9781DB] bg-[#F0ECFC] text-[#6550B9]',
  'Settling-in visit': 'border-l-[#E09B51] bg-[#FFF0DF] text-[#9B4F09]',
}
const shortDate = (date: Date) => format(date, 'yyyy-MM-dd')

export function BookingsCalendar({ bookings, onOpen, view, onViewChange }: Props) {
  const { serviceList, availability, today, workspace } = useDaymark()
  const timeFormat = workspace.profile.timeFormat
  const initial = new Date(`${today}T12:00:00`)
  const [activeDate, setActiveDate] = React.useState(initial)
  const weekStart = startOfWeek(activeDate, { weekStartsOn: 1 })
  const weekdays = Array.from({ length: 5 }, (_, index) => addDays(weekStart, index))
  const visibleBookings = bookings.filter(booking => booking.status === 'Confirmed')
  const goWeek = (amount: number) => setActiveDate(current => addDays(current, amount * 7))
  const serviceStyle = (name: string) => knownStyle[name] ?? 'border-l-[#279271] bg-[#E5F4ED] text-[#08715A]'
  const colourFor = (name: string) => serviceList.find(item => item.name === name)?.colour ?? '#279271'

  return (
    <section className="panel overflow-hidden" aria-label="Booking calendar">
      <div className="hidden flex-wrap items-center gap-3 border-b border-border px-5 py-4 lg:flex">
        <Button variant="secondary" onClick={() => setActiveDate(initial)}>Today</Button>
        <div className="flex items-center">
          <Button variant="icon" size="icon" aria-label={view === 'Week' ? 'Previous week' : 'Previous month'} onClick={() => view === 'Week' ? goWeek(-1) : setActiveDate(current => subMonths(current, 1))}><ChevronLeft strokeWidth={1.8} /></Button>
          <Button variant="icon" size="icon" aria-label={view === 'Week' ? 'Next week' : 'Next month'} onClick={() => view === 'Week' ? goWeek(1) : setActiveDate(current => addMonths(current, 1))}><ChevronRight strokeWidth={1.8} /></Button>
        </div>
        <h2 className="min-w-[180px] text-lg font-semibold">{view === 'Week' ? `${format(weekdays[0], 'd')} – ${format(weekdays[4], 'd MMMM yyyy')}` : format(activeDate, 'MMMM yyyy')}</h2>
        <div className="ml-auto flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
          {serviceList.map(service => <span key={service.id} className="flex items-center gap-2"><i className="size-2.5 rounded-full" style={{ background: service.colour }} />{service.name}</span>)}
          <div className="flex rounded-[10px] bg-[#E9EEEB] p-1" aria-label="Calendar view">
            <button className={`flex h-8 items-center gap-1.5 rounded-[7px] px-3 text-[13px] ${view === 'Week' ? 'bg-white font-semibold text-foreground shadow-sm' : 'text-muted-foreground'}`} onClick={() => onViewChange('Week')}><List className="size-4" strokeWidth={1.8} />Week</button>
            <button className={`flex h-8 items-center gap-1.5 rounded-[7px] px-3 text-[13px] ${view === 'Month' ? 'bg-white font-semibold text-foreground shadow-sm' : 'text-muted-foreground'}`} onClick={() => onViewChange('Month')}><CalendarDays className="size-4" strokeWidth={1.8} />Month</button>
          </div>
        </div>
      </div>
      {view === 'Week' ? (
        <>
        <div className="p-4 lg:hidden">
          <div className="mb-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="min-w-0 font-semibold">{format(activeDate, 'MMMM yyyy')}</h3>
              <div className="flex items-center gap-1">
                <Button variant="icon" size="icon" aria-label="Previous week" onClick={() => goWeek(-1)}><ChevronLeft strokeWidth={1.8} /></Button>
                <Button variant="icon" size="icon" aria-label="Next week" onClick={() => goWeek(1)}><ChevronRight strokeWidth={1.8} /></Button>
              </div>
            </div>
            <div className="flex rounded-[10px] bg-[#E9EEEB] p-1" aria-label="Calendar view">
              <button className="flex min-h-11 flex-1 items-center justify-center rounded-[7px] bg-white px-2.5 text-[13px] font-semibold shadow-sm" onClick={() => onViewChange('Week')}>Week</button>
              <button className="flex min-h-11 flex-1 items-center justify-center rounded-[7px] px-2.5 text-[13px] text-muted-foreground" onClick={() => onViewChange('Month')}>Month</button>
            </div>
          </div>
          <div className="mb-5 grid grid-cols-7 gap-1 text-center">
            {Array.from({ length: 7 }, (_, index) => addDays(weekStart, index)).map(day => {
              const key = shortDate(day)
              const selected = isSameDay(day, activeDate)
              return (
                <button key={key} onClick={() => setActiveDate(day)} className="flex min-h-14 flex-col items-center justify-center gap-1 text-xs">
                  <span className="text-muted-foreground">{format(day, 'EEE')}</span>
                  <span className={`flex size-9 items-center justify-center rounded-xl text-sm font-semibold ${selected ? 'bg-primary text-white' : isSameDay(day, initial) ? 'bg-accent text-primary' : ''}`}>{format(day, 'd')}</span>
                </button>
              )
            })}
          </div>
          <div className="mb-3 flex items-center justify-between text-sm">
            <p className="font-semibold">{isSameDay(activeDate, initial) ? `Today · ${visibleBookings.filter(booking => booking.date === shortDate(activeDate)).length} bookings` : format(activeDate, 'EEEE d MMMM')}</p>
            <span className="text-muted-foreground">{workspace.profile.timezone}</span>
          </div>
          <div className="space-y-2">
            {visibleBookings.filter(booking => booking.date === shortDate(activeDate)).sort((a, b) => a.time.localeCompare(b.time)).map(booking => (
              <button key={booking.id} onClick={() => onOpen(booking)} className={`flex min-h-14 w-full items-start gap-3 rounded-xl border-l-[3px] px-3 py-3 text-left ${serviceStyle(booking.service)}`} style={{ borderLeftColor: colourFor(booking.service) }}>
                <span className="num w-16 shrink-0 text-sm font-semibold">{formatClock(booking.time, timeFormat)}</span>
                <span className="min-w-0 flex-1"><span className="block font-semibold">{booking.name}</span><span className="text-sm opacity-80">{booking.service} · {booking.duration} min</span></span>
              </button>
            ))}
            {visibleBookings.filter(booking => booking.date === shortDate(activeDate)).length === 0 && <p className="rounded-xl bg-muted px-4 py-8 text-center text-sm text-muted-foreground">No bookings on this day.</p>}
          </div>
        </div>
        <div className="hidden overflow-x-auto lg:block">
          <div className="min-w-[940px]">
            <div className="grid grid-cols-[76px_repeat(5,minmax(140px,1fr))] border-b border-border">
              <div className="flex h-[62px] items-center justify-center text-sm font-medium text-muted-foreground">{workspace.profile.timezone.split('/').at(-1)}</div>
              {weekdays.map(day => (
                <div key={shortDate(day)} className={`flex h-[62px] items-center justify-center gap-2 border-l border-border text-sm font-medium ${isSameDay(day, initial) ? 'bg-[#F5FAF7]' : ''}`}>
                  <span className="text-muted-foreground">{format(day, 'EEE')}</span>
                  <span className={`inline-flex min-w-8 items-center justify-center rounded-full px-2 py-1 ${isSameDay(day, initial) ? 'bg-primary text-white' : ''}`}>{format(day, 'd')}</span>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-[76px_repeat(5,minmax(140px,1fr))]">
              <div className="relative" style={{ height: (endHour - startHour) * hourHeight }}>
                {Array.from({ length: endHour - startHour + 1 }, (_, index) => <div key={index} className="absolute right-0 w-full pr-3 text-right text-sm text-muted-foreground" style={{ top: index * hourHeight - 10 }}>{format(new Date(2027, 0, 1, startHour + index), 'HH:mm')}</div>)}
              </div>
              {weekdays.map(day => {
                const dayBookings = visibleBookings.filter(booking => booking.date === shortDate(day))
                return (
                  <div key={shortDate(day)} className={`relative border-l border-border ${isSameDay(day, initial) ? 'bg-[#F8FBF9]' : ''}`} style={{ height: (endHour - startHour) * hourHeight }}>
                    {Array.from({ length: endHour - startHour }, (_, index) => <div key={index} className="absolute inset-x-0 border-t border-[#E8EDEA]" style={{ top: index * hourHeight }} />)}
                    <div className="absolute inset-x-0 border-y border-[#E4EAE7]" style={{ top: 3 * hourHeight, height: hourHeight, backgroundImage: 'repeating-linear-gradient(135deg, #F7F9F8, #F7F9F8 5px, #EDF1EF 5px, #EDF1EF 6px)' }}>
                      <span className="flex h-full items-center justify-center text-sm text-muted-foreground">Lunch</span>
                    </div>
                    {dayBookings.map(booking => {
                      const top = ((toMinutes(booking.time) - startHour * 60) / 60) * hourHeight
                      const height = Math.max((booking.duration / 60) * hourHeight - 4, 28)
                      return (
                        <button key={booking.id} onClick={() => onOpen(booking)} className={`absolute left-1 right-1 z-10 overflow-hidden rounded-lg border-l-[3px] px-2.5 py-1.5 text-left text-[13px] font-medium leading-5 ${serviceStyle(booking.service)}`} style={{ top, height, borderLeftColor: colourFor(booking.service) }} aria-label={`${formatClock(booking.time, timeFormat)} ${booking.name}, ${booking.service}`}>
                          <span className="num mr-2">{formatClock(booking.time, timeFormat)}</span>{booking.name}
                          {height > 52 && <span className="mt-0.5 block truncate font-normal">{booking.service} · {formatRange(booking.time, booking.duration, timeFormat)}</span>}
                        </button>
                      )
                    })}
                    {isSameDay(day, initial) && <div className="absolute left-0 right-0 z-20 border-t-2 border-[#D96F53]" style={{ top: 0 }} aria-label="Current time, 09:00"><span className="absolute -left-1.5 -top-[5px] size-2.5 rounded-full bg-[#D96F53]" /></div>}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
        </>
      ) : (
        <div className="p-4 sm:p-5">
          <div className="mb-4 flex flex-col gap-3 lg:hidden">
            <div className="flex items-center justify-between gap-2">
              <h3 className="min-w-0 font-semibold">{format(activeDate, 'MMMM yyyy')}</h3>
              <div className="flex items-center gap-1">
                <Button variant="icon" size="icon" aria-label="Previous month" onClick={() => setActiveDate(current => subMonths(current, 1))}><ChevronLeft strokeWidth={1.8} /></Button>
                <Button variant="icon" size="icon" aria-label="Next month" onClick={() => setActiveDate(current => addMonths(current, 1))}><ChevronRight strokeWidth={1.8} /></Button>
              </div>
            </div>
            <div className="flex rounded-[10px] bg-[#E9EEEB] p-1" aria-label="Calendar view">
              <button className="flex min-h-11 flex-1 items-center justify-center rounded-[7px] px-2.5 text-[13px] text-muted-foreground" onClick={() => onViewChange('Week')}>Week</button>
              <button className="flex min-h-11 flex-1 items-center justify-center rounded-[7px] bg-white px-2.5 text-[13px] font-semibold shadow-sm" onClick={() => onViewChange('Month')}>Month</button>
            </div>
          </div>
          <div className="grid grid-cols-7 overflow-hidden rounded-xl border border-border">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(label => <div key={label} className="bg-[#F8FAF9] px-0.5 py-2 text-center text-[10px] font-medium text-muted-foreground sm:px-2 sm:py-3 sm:text-xs">{label}</div>)}
            {Array.from({ length: 42 }, (_, index) => {
              const first = startOfWeek(startOfMonth(activeDate), { weekStartsOn: 1 })
              const day = addDays(first, index)
              const key = shortDate(day)
              const dayBookings = visibleBookings.filter(booking => booking.date === key).sort((a, b) => a.time.localeCompare(b.time))
              const inMonth = day.getMonth() === activeDate.getMonth()
              const closed = isDateClosed(availability, key)
              return (
                <div key={key} className={`min-h-[68px] border-t border-border p-1 sm:min-h-[118px] sm:p-2 ${inMonth ? 'bg-white' : 'bg-[#FBFCFB] text-muted-foreground/60'}`}>
                  <span className={`inline-flex size-6 items-center justify-center rounded-full text-[11px] sm:size-7 sm:text-xs ${isSameDay(day, initial) ? 'bg-primary font-semibold text-white' : ''}`}>{format(day, 'd')}</span>
                  {closed && inMonth && <p className="mt-1 hidden text-xs text-muted-foreground sm:mt-2 sm:block">Closed</p>}
                  {dayBookings.length > 0 && (
                    <button type="button" onClick={() => { setActiveDate(day); onViewChange('Week') }} className="mt-1 flex min-h-8 w-full flex-wrap items-center gap-0.5 sm:hidden" aria-label={`${dayBookings.length} bookings on ${format(day, 'd MMMM')}`}>
                      {dayBookings.slice(0, 4).map(booking => (
                        <span key={booking.id} className="size-1.5 rounded-full" style={{ background: colourFor(booking.service) }} />
                      ))}
                      {dayBookings.length > 4 && <span className="text-[9px] font-medium leading-none text-primary">+{dayBookings.length - 4}</span>}
                    </button>
                  )}
                  <div className="mt-1 hidden flex-col gap-1 sm:flex">
                    {dayBookings.slice(0, 3).map(booking => <button key={booking.id} onClick={() => onOpen(booking)} className={`truncate rounded-md border-l-2 px-1.5 py-1 text-left text-[11px] font-medium leading-4 ${serviceStyle(booking.service)}`} style={{ borderLeftColor: colourFor(booking.service) }}><span className="num">{formatClock(booking.time, timeFormat)}</span> {booking.name.split(' ')[0]} {booking.name.split(' ')[1]?.[0]}.</button>)}
                    {dayBookings.length > 3 && <span className="pl-1 text-[11px] font-medium text-primary">+{dayBookings.length - 3} more</span>}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </section>
  )
}
