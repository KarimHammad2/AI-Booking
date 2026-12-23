'use client'

import * as React from 'react'
import { ArrowRight, MapPin, Phone, Plus } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Tooltip, XAxis, YAxis } from 'recharts'
import { Avatar, SourceLabel, StatusBadge } from '@/components/status'
import { Button } from '@/components/ui/button'
import { ChartContainer } from '@/components/ui/chart'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { type Booking, type Lead } from '@/lib/daymark-types'
import { formatClock, formatShortDate } from '@/lib/format'
import { useDaymark } from '@/lib/daymark-store'
import { SetupChecklist } from '@/components/setup-guide'

function localDate(iso: string, timeZone: string) {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso))
}

function activityChart(bookings: Booking[], today: string, rangeDays: number, timeZone: string) {
  return Array.from({ length: rangeDays }, (_, index) => {
    const date = new Date(`${today}T12:00:00`)
    date.setDate(date.getDate() - (rangeDays - 1 - index))
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
    const daily = bookings.filter(booking => (booking.status === 'Confirmed' || booking.status === 'Pending' || booking.status === 'Completed') && localDate(booking.createdAt, timeZone) === key)
    return { day: date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }), website: daily.filter(item => item.source === 'Website').length, ai: daily.filter(item => item.source === 'AI agent').length }
  })
}

function inPeriod(date: string, today: string, rangeDays: number) {
  const start = new Date(`${today}T12:00:00`)
  start.setDate(start.getDate() - rangeDays + 1)
  const startKey = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`
  return date >= startKey && date <= today
}

export function Overview({ bookings, leads, ownerName, onNew, onOpen, onCalendar, onBookings, onAnalytics, onOpenGuide, onNavigate }: { bookings: Booking[]; leads: Lead[]; ownerName: string; onNew: () => void; onOpen: (booking: Booking) => void; onCalendar: () => void; onBookings: () => void; onAnalytics?: () => void; onOpenGuide?: () => void; onNavigate?: (page: string) => void }) {
  const { today: todayKey, live, workspace } = useDaymark()
  const [range, setRange] = React.useState('Last 14 days')
  const rangeDays = Number(range.match(/\d+/)?.[0] ?? 14)
  const zone = workspace.profile.timezone || 'Europe/London'
  const periodLeads = leads.filter(lead => inPeriod(lead.created, todayKey, rangeDays))
  const converted = periodLeads.filter(lead => bookings.some(booking => booking.email.toLowerCase() === lead.email.toLowerCase() && (booking.status === 'Confirmed' || booking.status === 'Completed' || booking.status === 'Pending')))
  const website = bookings.filter(booking => (booking.status === 'Confirmed' || booking.status === 'Completed') && booking.source === 'Website' && inPeriod(localDate(booking.createdAt, zone), todayKey, rangeDays)).length
  const ai = bookings.filter(booking => (booking.status === 'Confirmed' || booking.status === 'Completed') && booking.source === 'AI agent' && inPeriod(localDate(booking.createdAt, zone), todayKey, rangeDays)).length
  const today = bookings.filter(booking => booking.status === 'Confirmed' && booking.date === todayKey).sort((a, b) => a.time.localeCompare(b.time))
  const recent = [...bookings].filter(booking => booking.status === 'Confirmed').sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 4)
  const firstName = ownerName.split(' ')[0]
  const conversion = periodLeads.length === 0 ? 0 : Math.round((converted.length / periodLeads.length) * 100)
  const headingDate = live ? new Date(`${todayKey}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : 'Tuesday, 19 January 2027'
  const [greeting, setGreeting] = React.useState('Hello')
  React.useEffect(() => {
    const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: 'numeric', hourCycle: 'h23' }).format(new Date()))
    setGreeting(hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening')
  }, [zone])

  return (
    <>
      <div className="mb-5 flex items-start justify-between gap-3 sm:mb-[26px] sm:items-end">
        <div className="min-w-0">
          <h1 className="page-title">{greeting}, {firstName}</h1>
          <p className="mt-1 text-muted-foreground">{headingDate}</p>
        </div>
        <Button className="shrink-0" onClick={onNew}><Plus data-icon="inline-start" strokeWidth={1.8} /><span className="hidden sm:inline">New booking</span><span className="sm:hidden">New</span></Button>
      </div>
      {onOpenGuide && onNavigate && <SetupChecklist onOpenGuide={onOpenGuide} onNavigate={onNavigate} />}
      <div className="mb-5 grid gap-5 xl:grid-cols-[1.73fr_1fr]">
        <section className="panel overflow-hidden">
          <div className="flex min-h-[66px] items-center justify-between gap-3 px-4 py-3 sm:h-[66px] sm:px-6 sm:py-0">
            <div className="flex items-center gap-3">
              <h2 className="panel-title">Booking activity</h2>
              {onAnalytics && <button onClick={onAnalytics} className="text-[13px] font-semibold text-primary">Analytics</button>}
            </div>
            <Select value={range} onValueChange={value => value && setRange(value)}>
              <SelectTrigger className="h-[33px] w-[140px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Last 14 days">Last 14 days</SelectItem>
                <SelectItem value="Last 30 days">Last 30 days</SelectItem>
                <SelectItem value="Last 90 days">Last 90 days</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-3 px-2">
            {[['Bookings', String(bookings.filter(booking => (booking.status === 'Confirmed' || booking.status === 'Completed') && inPeriod(localDate(booking.createdAt, zone), todayKey, rangeDays)).length)], ['New leads', String(periodLeads.length)], ['Conversion', periodLeads.length === 0 ? '—' : `${conversion}%`]].map(([label, value], index) => (
              <div key={label} className={`px-3 sm:px-4 ${index ? 'border-l border-border' : ''}`}>
                <p className="text-xs text-muted-foreground sm:text-sm">{label}</p>
                <p className="num mt-1 text-[22px] font-bold tracking-[-1.2px] sm:text-[29px]">{value}</p>
              </div>
            ))}
          </div>
          <ChartContainer className="mt-4 h-[190px] w-full px-4 aspect-auto" config={{ website: { label: 'Website', color: '#0A8166' }, ai: { label: 'AI agent', color: '#ABA0EF' } }}>
            <BarChart data={activityChart(bookings, todayKey, rangeDays, zone)} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="#E1E8E4" strokeDasharray="3 4" />
              <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fill: '#60716C', fontSize: 12 }} />
              <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: '#60716C', fontSize: 12 }} />
              <Tooltip cursor={{ fill: '#F6F8F7' }} contentStyle={{ borderColor: '#E1E7E4', borderRadius: 10, fontSize: 12 }} />
              <Bar dataKey="website" name="Website" stackId="bookings" fill="#0A8166" radius={[3, 3, 0, 0]} />
              <Bar dataKey="ai" name="AI agent" stackId="bookings" fill="#ABA0EF" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ChartContainer>
          <div className="flex flex-wrap gap-4 px-4 pb-5 text-[12.5px] text-[#526660] sm:gap-5 sm:px-6">
            <span className="flex items-center gap-2"><i className="size-2.5 rounded-[3px] bg-[#0A8166]" />Website <strong>{website}</strong></span>
            <span className="flex items-center gap-2"><i className="size-2.5 rounded-[3px] bg-[#ABA0EF]" />AI agent <strong>{ai}</strong></span>
          </div>
        </section>
        <section className="panel overflow-hidden">
          <div className="flex min-h-[65px] items-center justify-between gap-3 border-b border-[#EBEFED] px-4 py-3 sm:h-[65px] sm:px-6 sm:py-0">
            <h2 className="panel-title">Today’s schedule</h2>
            <button onClick={onCalendar} className="inline-flex min-h-11 items-center gap-1.5 text-[13px] font-semibold text-primary">Calendar <ArrowRight className="size-[15px]" strokeWidth={1.8} /></button>
          </div>
          <div className="px-4 sm:px-5">
            {today.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">No bookings scheduled today.</p>}
            {today.map(item => (
              <button key={item.id} onClick={() => onOpen(item)} className="flex h-[78px] w-full items-center gap-4 border-b border-[#EBEFED] text-left last:border-0">
                <time className="num w-[42px] text-sm font-medium">{item.time}</time>
                <span className="h-[37px] w-[3px] rounded" style={{ background: item.service === 'Parent call' ? '#9C8FE1' : item.service === 'Settling-in visit' ? '#E1A768' : '#2F9B7B' }} />
                <span className="min-w-0 flex-1"><span className="block truncate font-medium">{item.name}</span><span className="mt-1 block truncate text-sm text-muted-foreground">{item.service} · {item.duration} min</span></span>
                {item.service === 'Parent call' ? <Phone className="size-[17px] text-muted-foreground" strokeWidth={1.8} /> : <MapPin className="size-[17px] text-muted-foreground" strokeWidth={1.8} />}
              </button>
            ))}
          </div>
        </section>
      </div>
      <section className="panel overflow-hidden">
        <div className="flex min-h-[60px] items-center justify-between gap-3 px-4 py-3 sm:h-[60px] sm:px-6 sm:py-0">
          <h2 className="panel-title">Recent bookings</h2>
          <button onClick={onBookings} className="inline-flex min-h-11 items-center gap-1.5 text-[13px] font-semibold text-primary"><span className="hidden sm:inline">View all bookings</span><span className="sm:hidden">View all</span> <ArrowRight className="size-[15px]" strokeWidth={1.8} /></button>
        </div>
        <div className="hidden grid-cols-[1.34fr_1.18fr_1.17fr_1.03fr_.86fr_20px] bg-[#F8FAF9] px-6 py-2.5 text-[12.5px] text-muted-foreground md:grid">
          <span>Customer</span><span>Service</span><span>Date and time</span><span>Booked via</span><span>Status</span><span />
        </div>
        {recent.map(booking => (
          <button key={booking.id} onClick={() => onOpen(booking)} className="flex w-full flex-col gap-2 border-t border-[#EBEFED] px-4 py-3 text-left hover:bg-muted/40 md:grid md:h-[59px] md:grid-cols-[1.34fr_1.18fr_1.17fr_1.03fr_.86fr_20px] md:items-center md:px-6 md:py-0">
            <span className="flex items-center gap-2.5 font-medium"><Avatar name={booking.name} />{booking.name}</span>
            <span className="text-[#354943]">{booking.service}</span>
            <span className="num text-[#354943]">{formatShortDate(booking.date)} · {formatClock(booking.time, workspace.profile.timeFormat)}</span>
            <SourceLabel source={booking.source} />
            <StatusBadge status={booking.status} />
          </button>
        ))}
      </section>
    </>
  )
}
