'use client'

import * as React from 'react'
import { ArrowRight, MapPin, Phone, Plus } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Tooltip, XAxis, YAxis } from 'recharts'
import { Avatar, SourceLabel, StatusBadge } from '@/components/status'
import { Button } from '@/components/ui/button'
import { ChartContainer } from '@/components/ui/chart'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { DEMO_DATE, DEMO_NOW_LABEL, type Booking, type Lead } from '@/lib/daymark-types'
import { formatShortDate } from '@/lib/format'

function activityChart(leads: Lead[], rangeDays: number) {
  return Array.from({ length: 14 }, (_, index) => {
    const day = 6 + index
    const daily = leads.filter(lead => lead.status === 'Booked' && Number(lead.created.slice(-2)) === day && 19 - day < rangeDays)
    return { day: index === 0 ? '6 Jan' : String(day), website: daily.filter(lead => lead.source === 'Website').length, ai: daily.filter(lead => lead.source === 'AI agent').length }
  })
}

export function Overview({ bookings, leads, ownerName, onNew, onOpen, onCalendar, onBookings }: { bookings: Booking[]; leads: Lead[]; ownerName: string; onNew: () => void; onOpen: (booking: Booking) => void; onCalendar: () => void; onBookings: () => void }) {
  const [range, setRange] = React.useState('Last 14 days')
  const rangeDays = Number(range.match(/\d+/)?.[0] ?? 14)
  const periodLeads = leads.filter(lead => 19 - Number(lead.created.slice(-2)) < rangeDays || rangeDays > 14)
  const booked = periodLeads.filter(lead => lead.status === 'Booked')
  const website = booked.filter(lead => lead.source === 'Website').length
  const ai = booked.filter(lead => lead.source === 'AI agent').length
  const today = bookings.filter(booking => booking.status === 'Confirmed' && booking.date === DEMO_DATE).sort((a, b) => a.time.localeCompare(b.time))
  const recent = [...bookings].filter(booking => booking.status === 'Confirmed').sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 4)
  const firstName = ownerName.split(' ')[0]

  return (
    <>
      <div className="mb-[26px] flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="page-title">Good morning, {firstName}</h1>
          <p className="mt-1 text-muted-foreground">{DEMO_NOW_LABEL}</p>
        </div>
        <Button onClick={onNew}><Plus data-icon="inline-start" strokeWidth={1.8} />New booking</Button>
      </div>
      <div className="mb-5 grid gap-5 xl:grid-cols-[1.73fr_1fr]">
        <section className="panel overflow-hidden">
          <div className="flex h-[66px] items-center justify-between px-6">
            <h2 className="panel-title">Booking activity</h2>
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
            {[['Bookings', String(booked.length)], ['New leads', String(periodLeads.length)], ['Conversion', `${Math.round((booked.length / Math.max(periodLeads.length, 1)) * 100)}%`]].map(([label, value], index) => (
              <div key={label} className={`px-4 ${index ? 'border-l border-border' : ''}`}>
                <p className="text-sm text-muted-foreground">{label}</p>
                <p className="num mt-1 text-[29px] font-bold tracking-[-1.2px]">{value}</p>
              </div>
            ))}
          </div>
          <ChartContainer className="mt-4 h-[190px] w-full px-4 aspect-auto" config={{ website: { label: 'Website', color: '#0A8166' }, ai: { label: 'AI agent', color: '#ABA0EF' } }}>
            <BarChart data={activityChart(periodLeads, rangeDays)} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="#E1E8E4" strokeDasharray="3 4" />
              <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fill: '#60716C', fontSize: 12 }} />
              <YAxis domain={[0, 6]} ticks={[0, 2, 4, 6]} tickLine={false} axisLine={false} tick={{ fill: '#60716C', fontSize: 12 }} />
              <Tooltip cursor={{ fill: '#F6F8F7' }} contentStyle={{ borderColor: '#E1E7E4', borderRadius: 10, fontSize: 12 }} />
              <Bar dataKey="website" name="Website" stackId="bookings" fill="#0A8166" radius={[3, 3, 0, 0]} />
              <Bar dataKey="ai" name="AI agent" stackId="bookings" fill="#ABA0EF" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ChartContainer>
          <div className="flex gap-5 px-6 pb-5 text-[12.5px] text-[#526660]">
            <span className="flex items-center gap-2"><i className="size-2.5 rounded-[3px] bg-[#0A8166]" />Website <strong>{website}</strong></span>
            <span className="flex items-center gap-2"><i className="size-2.5 rounded-[3px] bg-[#ABA0EF]" />AI agent <strong>{ai}</strong></span>
          </div>
        </section>
        <section className="panel overflow-hidden">
          <div className="flex h-[65px] items-center justify-between border-b border-[#EBEFED] px-6">
            <h2 className="panel-title">Today’s schedule</h2>
            <button onClick={onCalendar} className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-primary">Calendar <ArrowRight className="size-[15px]" strokeWidth={1.8} /></button>
          </div>
          <div className="px-5">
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
        <div className="flex h-[60px] items-center justify-between px-6">
          <h2 className="panel-title">Recent bookings</h2>
          <button onClick={onBookings} className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-primary">View all bookings <ArrowRight className="size-[15px]" strokeWidth={1.8} /></button>
        </div>
        <div className="hidden grid-cols-[1.34fr_1.18fr_1.17fr_1.03fr_.86fr_20px] bg-[#F8FAF9] px-6 py-2.5 text-[12.5px] text-muted-foreground md:grid">
          <span>Customer</span><span>Service</span><span>Date and time</span><span>Booked via</span><span>Status</span><span />
        </div>
        {recent.map(booking => (
          <button key={booking.id} onClick={() => onOpen(booking)} className="flex w-full flex-col gap-2 border-t border-[#EBEFED] px-6 py-3 text-left hover:bg-muted/40 md:grid md:h-[59px] md:grid-cols-[1.34fr_1.18fr_1.17fr_1.03fr_.86fr_20px] md:items-center md:py-0">
            <span className="flex items-center gap-2.5 font-medium"><Avatar name={booking.name} />{booking.name}</span>
            <span className="text-[#354943]">{booking.service}</span>
            <span className="num text-[#354943]">{formatShortDate(booking.date)} · {booking.time}</span>
            <SourceLabel source={booking.source} />
            <StatusBadge status={booking.status} />
          </button>
        ))}
      </section>
    </>
  )
}
