'use client'

import * as React from 'react'
import { CalendarDays, Check, ChevronRight, Clock3, DoorOpen, Globe, Phone, RotateCcw, ToyBrick, UserRound, Waypoints } from 'lucide-react'
import { WillowMark } from '@/components/brand'
import { useLandingDemo } from '@/components/landing/landing-demo-provider'
import { addMinutes } from '@/lib/availability'
import { ALEX_MORGAN, LANDING_DEMO_DATES, LANDING_FRIDAY, landingServices, type LandingChannel } from '@/lib/landing-demo'
import { formatLongDate, formatShortDate } from '@/lib/format'
import type { Booking } from '@/lib/daymark-types'

const icons = {
  'Nursery tour': DoorOpen,
  'Parent call': Phone,
  'Settling-in visit': ToyBrick,
} as const

const aiPrompts = ['I’d like to tour the nursery', 'Can someone call me?', 'I’d like a settling-in visit']

export function LandingBooking({ channel, onChannelChange }: { channel: LandingChannel; onChannelChange: (channel: LandingChannel) => void }) {
  const demo = useLandingDemo()
  const services = React.useMemo(() => landingServices(), [])
  const announce = demo.announce
  const [stage, setStage] = React.useState(0)
  const [serviceName, setServiceName] = React.useState(services[0]?.name ?? 'Nursery tour')
  const [date, setDate] = React.useState<string>(LANDING_FRIDAY)
  const [time, setTime] = React.useState<string | null>(null)
  const [confirmed, setConfirmed] = React.useState<Booking | null>(null)
  const [error, setError] = React.useState('')
  const confirming = React.useRef(false)
  const service = services.find(item => item.name === serviceName) ?? services[0]
  const times = demo.availableTimes(date, service.name)
  const Icon = icons[service.name as keyof typeof icons] ?? DoorOpen

  const reset = (nextChannel = channel) => {
    confirming.current = false
    setStage(0)
    setServiceName(services[0]?.name ?? 'Nursery tour')
    setDate(LANDING_FRIDAY)
    setTime(null)
    setConfirmed(null)
    setError('')
    onChannelChange(nextChannel)
    announce('Booking demo restarted.')
  }

  const previousChannel = React.useRef(channel)
  React.useEffect(() => {
    if (previousChannel.current === channel) return
    previousChannel.current = channel
    confirming.current = false
    setStage(0)
    setServiceName(services[0]?.name ?? 'Nursery tour')
    setDate(LANDING_FRIDAY)
    setTime(null)
    setConfirmed(null)
    setError('')
    announce('Switched booking channel. Choose a service to continue.')
  }, [announce, channel, services])

  React.useEffect(() => {
    if (confirmed && !demo.state.demoBookingIds.includes(confirmed.id)) {
      confirming.current = false
      setStage(0)
      setTime(null)
      setConfirmed(null)
      setError('')
    }
  }, [confirmed, demo.state.demoBookingIds])

  React.useEffect(() => {
    if (stage === 1 && time && !times.includes(time)) setTime(null)
  }, [stage, time, times])

  const review = () => {
    if (!time) return
    setStage(2)
    demo.announce('Review your booking before you confirm.')
  }

  const confirm = () => {
    if (!time || confirming.current || confirmed) return
    confirming.current = true
    const result = demo.confirmBooking({ service: service.name, date, time, channel })
    if ('error' in result) {
      confirming.current = false
      setError(result.error)
      setStage(1)
      setTime(null)
      announce(result.error)
      return
    }
    setConfirmed(result)
    setStage(3)
    setError('')
  }

  const viewInCalendar = () => {
    if (!confirmed) return
    demo.setWidgetOpen(false)
    demo.revealBooking(confirmed.id)
  }

  return (
    <div className="landing-book-card" id="book-form">
      <div className="mb-5 flex items-center justify-between gap-3 border-b border-[#ebf0ec] pb-4">
        <span className="flex items-center gap-2 font-semibold"><WillowMark className="size-8" />Willow Nursery</span>
        <button type="button" onClick={() => reset()} className="inline-flex min-h-11 items-center gap-1.5 text-[14px] font-medium text-[#096550]"><RotateCcw className="size-4" strokeWidth={1.8} />Start over</button>
      </div>
      {stage === 0 && (
        <>
          {channel === 'ai' ? (
            <p className="mb-4 flex items-start gap-3 text-[16px] font-medium"><span className="grid size-9 place-items-center rounded-xl bg-[#f0ebff] text-[#5F4FA2]"><Waypoints className="size-4" strokeWidth={1.8} /></span>Hi, I’m helping with a Willow Nursery booking. What would you like to arrange?</p>
          ) : <h3 className="text-[22px] font-semibold tracking-[-0.04em]">Choose a service</h3>}
          <div className="mt-3 grid gap-2.5">
            {services.map((item, index) => {
              const ItemIcon = icons[item.name as keyof typeof icons] ?? DoorOpen
              return (
                <button key={item.id} type="button" onClick={() => { setServiceName(item.name); setDate(LANDING_FRIDAY); setTime(null); setStage(1); demo.announce('Choose a date and time.') }} className="flex min-h-[72px] items-center gap-3 rounded-[14px] border border-[#DFe8E2] px-3 py-3 text-left hover:border-[#9bbab0] hover:bg-[#f6faf8]">
                  <span className="grid size-10 place-items-center rounded-[11px]" style={{ background: `${item.colour}22`, color: item.colour }}><ItemIcon className="size-5" strokeWidth={1.8} /></span>
                  <span className="min-w-0 flex-1">
                    <b className="block text-[15px]">{channel === 'ai' ? aiPrompts[index] : item.name}</b>
                    <small className="text-[13px] text-[#60716c]">{item.duration} min · {item.description}</small>
                  </span>
                  <ChevronRight className="size-4 text-[#597468]" strokeWidth={1.8} />
                </button>
              )
            })}
          </div>
        </>
      )}
      {stage === 1 && (
        <>
          {channel === 'ai' ? (
            <p className="mb-4 flex items-start gap-3 text-[16px] font-medium"><span className="grid size-9 place-items-center rounded-xl bg-[#f0ebff] text-[#5F4FA2]"><Waypoints className="size-4" strokeWidth={1.8} /></span>I’ve checked the calendar. Which time suits you for a {service.name.toLowerCase()}?</p>
          ) : <h3 className="text-[22px] font-semibold tracking-[-0.04em]">{service.name} · {service.duration} min</h3>}
          <div className="mt-4 grid grid-cols-3 gap-2">
            {LANDING_DEMO_DATES.map(day => (
              <button key={day} type="button" aria-pressed={date === day} onClick={() => { setDate(day); setTime(null) }} className={`min-h-11 rounded-[10px] border text-[13px] font-medium ${date === day ? 'border-[#096550] bg-[#096550] text-white' : 'border-[#DFe8E2]'}`}>{formatShortDate(day)}</button>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {times.map(slot => (
              <button key={slot} type="button" aria-pressed={time === slot} onClick={() => { setTime(slot); demo.announce(`${slot} selected.`) }} className={`min-h-11 rounded-[10px] border text-[14px] font-medium ${time === slot ? 'border-[#096550] bg-[#E5F4ED] text-[#096550]' : 'border-[#DFe8E2]'}`}>{slot}</button>
            ))}
            {times.length === 0 && <p className="col-span-3 text-sm text-[#60716c]">All times are taken. Please choose another day.</p>}
          </div>
          <p className="mt-3 flex items-center gap-2 text-[13px] text-[#60716c]"><Globe className="size-3.5" strokeWidth={1.8} />London (GMT) · January 2027</p>
          {error && <p className="mt-2 text-sm text-[#9a332a]" role="alert">{error}</p>}
          <div className="mt-5 flex items-center justify-between gap-3">
            <button type="button" onClick={() => setStage(0)} className="min-h-11 text-[14px] font-medium text-[#096550]">Back</button>
            <button type="button" disabled={!time} onClick={review} className="landing-cta primary disabled:cursor-not-allowed disabled:bg-[#e5ebe8] disabled:text-[#667970]">Review booking</button>
          </div>
        </>
      )}
      {stage === 2 && time && (
        <>
          {channel === 'ai' ? (
            <p className="mb-4 flex items-start gap-3 text-[16px] font-medium"><span className="grid size-9 place-items-center rounded-xl bg-[#f0ebff] text-[#5F4FA2]"><Waypoints className="size-4" strokeWidth={1.8} /></span>Shall I book this time and share your contact details?</p>
          ) : <h3 className="text-[22px] font-semibold tracking-[-0.04em]">Review your booking</h3>}
          <div className="mt-4 grid gap-3 rounded-2xl bg-[#f5f8f6] p-4 text-[15px]">
            <p className="flex items-center gap-2 font-semibold"><Icon className="size-4 text-[#346851]" strokeWidth={1.8} />{service.name}</p>
            <p className="flex items-center gap-2"><CalendarDays className="size-4 text-[#346851]" strokeWidth={1.8} />{formatLongDate(date)}</p>
            <p className="flex items-center gap-2"><Clock3 className="size-4 text-[#346851]" strokeWidth={1.8} />{time} – {addMinutes(time, service.duration)} GMT</p>
            <p className="flex items-center gap-2"><UserRound className="size-4 text-[#346851]" strokeWidth={1.8} />{ALEX_MORGAN.name} · Demo contact</p>
          </div>
          <div className="mt-5 flex items-center justify-between gap-3">
            <button type="button" onClick={() => setStage(1)} className="min-h-11 text-[14px] font-medium text-[#096550]">Change time</button>
            <button type="button" onClick={confirm} className="landing-cta primary">Confirm booking</button>
          </div>
        </>
      )}
      {stage === 3 && confirmed && (
        <div className="flex min-h-[19rem] flex-col items-center justify-center text-center">
          <span className="mb-4 grid size-14 place-items-center rounded-full bg-[#E5F4ED] text-[#096550]"><Check className="size-7" strokeWidth={1.8} /></span>
          <h3 className="text-[22px] font-semibold tracking-[-0.04em]">Demo booking confirmed</h3>
          <p className="mt-2 text-[#315b4a]">{confirmed.service} · {formatShortDate(confirmed.date)} · {confirmed.time} GMT</p>
          <p className="mt-2 text-sm text-[#60716c]">Source · {confirmed.source}</p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button type="button" onClick={() => { demo.undoBooking(confirmed.id); reset(channel) }} className="min-h-11 text-[14px] font-medium text-[#096550]">Undo booking</button>
            <button type="button" onClick={() => reset(channel)} className="landing-cta secondary">Book another</button>
            <button type="button" onClick={viewInCalendar} className="landing-cta primary">View booking</button>
          </div>
        </div>
      )}
    </div>
  )
}
