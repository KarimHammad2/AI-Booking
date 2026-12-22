'use client'

import * as React from 'react'
import { BriefcaseBusiness, CalendarDays, CircleCheck, Clock3, Dumbbell, House, Scissors, Sprout, Stethoscope, UserRound, Waypoints } from 'lucide-react'
import { useLandingDemo } from '@/components/landing/landing-demo-provider'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { addMinutes } from '@/lib/availability'
import {
  ALEX_MORGAN,
  INDUSTRY_EXAMPLES,
  LANDING_DEMO_DATES,
  LANDING_FRIDAY,
  industryAvailableTimes,
  preferredIndustryTime,
  visibleIndustryTimes,
  weekdayName,
  type IndustryLocalBooking,
} from '@/lib/landing-demo'
import { formatLongDate } from '@/lib/format'

const icons = {
  Sprout,
  Stethoscope,
  Scissors,
  House,
  BriefcaseBusiness,
  Dumbbell,
} as const

type Stage = 'select' | 'review' | 'receipt'

function dayButtonLabel(date: string) {
  return new Date(`${date}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' })
}

export function LandingIndustries() {
  const demo = useLandingDemo()
  const [sector, setSector] = React.useState(0)
  const [offer, setOffer] = React.useState(0)
  const [date, setDate] = React.useState<string>(LANDING_FRIDAY)
  const [time, setTime] = React.useState<string | null>('10:30')
  const [stage, setStage] = React.useState<Stage>('select')
  const [savedId, setSavedId] = React.useState<string | null>(null)
  const [localBookings, setLocalBookings] = React.useState<IndustryLocalBooking[]>([])
  const [conflict, setConflict] = React.useState(false)
  const localId = React.useRef(1)
  const statusRef = React.useRef<HTMLHeadingElement>(null)
  const industry = INDUSTRY_EXAMPLES[sector]
  const service = industry.offers[offer]
  const Icon = icons[industry.icon]
  const slots = industryAvailableTimes(sector, date, offer, demo.state, localBookings)
  const visible = visibleIndustryTimes(slots, time)
  const weekday = weekdayName(date)
  const prompt = service.prompt.replace('{day}', weekday)

  const resetSelection = React.useCallback((nextSector = 0) => {
    const nextIndustry = INDUSTRY_EXAMPLES[nextSector]
    const nextSlots = industryAvailableTimes(nextSector, LANDING_FRIDAY, 0, demo.state, localBookings)
    setSector(nextSector)
    setOffer(0)
    setDate(LANDING_FRIDAY)
    setTime(preferredIndustryTime(nextSector, LANDING_FRIDAY, nextSlots))
    setStage('select')
    setSavedId(null)
    setConflict(false)
  }, [demo.state, localBookings])

  React.useEffect(() => {
    resetSelection(0)
    // Fresh selection when the page asks for a new industry demo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demo.industryResetKey])

  React.useEffect(() => {
    if (stage !== 'select') return
    if (time && slots.includes(time)) return
    setTime(preferredIndustryTime(sector, date, slots))
  }, [date, sector, slots, stage, time])

  React.useEffect(() => {
    if (stage === 'receipt' && sector === 0 && savedId && !demo.state.demoBookingIds.includes(savedId)) {
      setStage('select')
      setSavedId(null)
      setTime(preferredIndustryTime(0, date, industryAvailableTimes(0, date, offer, demo.state, localBookings)))
    }
  }, [date, demo.state, localBookings, offer, savedId, sector, stage])

  const reply = (() => {
    if (stage === 'review' && time) return `Shall I book ${time} on ${weekday} with ${industry.brand} and share your contact details?`
    if (stage === 'receipt' && time) return `You’re booked with ${industry.brand} for ${weekday} at ${time}. They have your contact details.`
    if (!time) return `I can’t find a time on ${weekday}. Would another day work?`
    return `${industry.brand} has an opening at ${time}. ${service.followup} Would that work for you?`
  })()

  const chooseSector = (value: string) => {
    const next = Number(value)
    if (Number.isNaN(next) || next === sector) return
    resetSelection(next)
    demo.announce(`${INDUSTRY_EXAMPLES[next].brand} selected. ${INDUSTRY_EXAMPLES[next].offers[0].name}, ${INDUSTRY_EXAMPLES[next].offers[0].duration} minutes.`)
  }

  const chooseOffer = (value: string | null) => {
    if (value == null) return
    const next = Number(value)
    const nextSlots = industryAvailableTimes(sector, date, next, demo.state, localBookings)
    setOffer(next)
    setTime(preferredIndustryTime(sector, date, nextSlots))
    setConflict(false)
    demo.announce(`${industry.offers[next].name}, ${industry.offers[next].duration} minutes. Available times updated.`)
  }

  const chooseDate = (next: string) => {
    const nextSlots = industryAvailableTimes(sector, next, offer, demo.state, localBookings)
    const nextTime = preferredIndustryTime(sector, next, nextSlots)
    setDate(next)
    setTime(nextTime)
    setConflict(false)
    demo.announce(`${formatLongDate(next)}. ${nextTime ? `Selected time ${nextTime} GMT.` : 'No times available.'}`)
  }

  const review = () => {
    if (!time || !slots.includes(time)) {
      setConflict(true)
      setTime(preferredIndustryTime(sector, date, slots))
      return
    }
    setStage('review')
    setConflict(false)
    demo.announce(`Review your booking at ${time} GMT for ${industry.brand}.`)
    window.setTimeout(() => statusRef.current?.focus(), 0)
  }

  const confirm = () => {
    if (stage !== 'review' || !time) return
    const stillOpen = industryAvailableTimes(sector, date, offer, demo.state, localBookings).includes(time)
    if (!stillOpen) {
      setStage('select')
      setTime(null)
      setConflict(true)
      demo.announce('That time is taken. Please review another time.')
      return
    }
    if (sector === 0) {
      const result = demo.confirmBooking({ service: service.name, date, time, channel: 'ai' })
      if ('error' in result) {
        setStage('select')
        setTime(null)
        setConflict(true)
        demo.announce(result.error)
        return
      }
      setSavedId(result.id)
    } else {
      const id = `EX-${localId.current++}`
      setLocalBookings(current => [...current, { id, sector, date, time, duration: service.duration }])
      setSavedId(id)
    }
    setStage('receipt')
    window.setTimeout(() => statusRef.current?.focus(), 0)
  }

  const undo = () => {
    if (stage !== 'receipt' || !savedId) return
    if (sector === 0) demo.undoBooking(savedId)
    else setLocalBookings(current => current.filter(item => item.id !== savedId))
    setSavedId(null)
    setStage('select')
    setTime(null)
    demo.announce('Demo booking removed.')
  }

  return (
    <section className="landing-industries" id="industries" aria-labelledby="industries-title">
      <div className="landing-inner" id="demo">
        <header className="landing-intro">
          <p className="landing-kicker">Industries</p>
          <h2 id="industries-title" className="landing-display">
            What would <span className="landing-italic">your customers ask?</span>
          </h2>
          <p>Choose an industry to see how a customer books through an AI agent. You can change the service or time before confirming.</p>
        </header>
        <Tabs value={String(sector)} onValueChange={chooseSector} className="landing-industry-tabs">
          <TabsList variant="line" aria-label="Industry examples" className="landing-industry-tablist">
            {INDUSTRY_EXAMPLES.map((item, index) => {
              const TabIcon = icons[item.icon]
              return (
                <TabsTrigger key={item.id} value={String(index)} className="landing-industry-tab">
                  <TabIcon className="size-4" strokeWidth={1.8} />
                  {item.label}
                </TabsTrigger>
              )
            })}
          </TabsList>
          <TabsContent value={String(sector)} className="landing-industry-panel">
            <div className="landing-industry-demo">
              <div className="landing-industry-prompt">
                <p className="landing-agent-ident"><UserRound className="size-4" strokeWidth={1.8} />Customer</p>
                <blockquote>“{prompt}”</blockquote>
                <div className="landing-prompt-response">
                  <p className={`landing-agent-ident ${stage === 'receipt' ? 'saved' : ''}`}>
                    {stage === 'receipt' ? <CircleCheck className="size-4" strokeWidth={1.8} /> : <Waypoints className="size-4" strokeWidth={1.8} />}
                    Their AI agent
                  </p>
                  <p>{time && reply.includes(time) ? reply.split(time).flatMap((part, index, parts) => index < parts.length - 1 ? [part, <strong key={`${time}-${index}`}>{time}</strong>] : [part]) : reply}</p>
                </div>
              </div>
              <div className="landing-industry-form">
                <div className="landing-industry-business">
                  <span className="landing-industry-brand" style={{ background: industry.bg, color: industry.ink }}>
                    <Icon className="size-6" strokeWidth={1.8} />
                  </span>
                  <div>
                    <h3>{industry.brand}</h3>
                    <p>{industry.place}</p>
                  </div>
                </div>
                {stage === 'select' ? (
                  <>
                    <div className="landing-industry-label">
                      <label htmlFor="industry-service">Service</label>
                      <small>{service.duration} min</small>
                    </div>
                    <Select value={String(offer)} onValueChange={chooseOffer}>
                      <SelectTrigger id="industry-service" className="landing-industry-select">
                        <SelectValue>{service.name}</SelectValue>
                      </SelectTrigger>
                      <SelectContent align="start" alignItemWithTrigger={false}>
                        {industry.offers.map((item, index) => (
                          <SelectItem key={item.name} value={String(index)}>{item.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <div className="landing-industry-part">
                      <div className="landing-industry-label" id="industry-day-label">
                        <span>Date</span>
                        <small>January 2027</small>
                      </div>
                      <div className="landing-industry-days" role="group" aria-labelledby="industry-day-label">
                        {LANDING_DEMO_DATES.map(day => (
                          <button key={day} type="button" aria-pressed={date === day} onClick={() => chooseDate(day)}>{dayButtonLabel(day)}</button>
                        ))}
                      </div>
                    </div>
                    <div className="landing-industry-part">
                      <div className="landing-industry-label" id="industry-time-label">
                        <span>Available times</span>
                        <small>London (GMT)</small>
                      </div>
                      <div className="landing-industry-slots" role="group" aria-labelledby="industry-time-label" style={{ ['--slot-count' as string]: String(visible.length || 1) }}>
                        {visible.map(slot => (
                          <button key={slot} type="button" aria-pressed={time === slot} onClick={() => { setTime(slot); demo.announce(`${slot} selected.`) }}>{slot}</button>
                        ))}
                        {visible.length === 0 && <p>This day is full. Please choose another date or service.</p>}
                      </div>
                    </div>
                    {conflict && <p className="landing-industry-alert" role="alert">That time is taken. Please review another time.</p>}
                    <Button type="button" className="landing-cta primary landing-industry-cta" disabled={!time} onClick={review}>Review booking</Button>
                  </>
                ) : (
                  <>
                    <h4 ref={statusRef} tabIndex={-1} className="landing-industry-status">
                      {stage === 'receipt' && <CircleCheck className="size-6" strokeWidth={1.8} />}
                      {stage === 'receipt' ? 'Demo booking confirmed' : 'Review your booking'}
                    </h4>
                    {stage === 'receipt' && (
                      <p className="landing-industry-result">
                        {time} · AI agent
                        {sector === 0 && savedId ? (
                          <>
                            {' · '}
                            <button type="button" className="landing-view-sample" onClick={() => demo.revealBooking(savedId)}>View booking</button>
                          </>
                        ) : ' · This example uses a sample calendar and contact.'}
                      </p>
                    )}
                    <div className="landing-industry-record">
                      <p><Icon className="size-4" strokeWidth={1.8} />{service.name} · {service.duration} min</p>
                      <p><CalendarDays className="size-4" strokeWidth={1.8} />{formatLongDate(date)}</p>
                      <p><Clock3 className="size-4" strokeWidth={1.8} />{time} – {time ? addMinutes(time, service.duration) : ''} GMT</p>
                      <p><UserRound className="size-4" strokeWidth={1.8} />{ALEX_MORGAN.name} · Demo contact</p>
                      <p><Waypoints className="size-4" strokeWidth={1.8} />{stage === 'receipt' ? 'Booked via AI agent' : 'Booking method · AI agent'}</p>
                    </div>
                    <div className="landing-industry-footer">
                      {stage === 'receipt' ? (
                        <>
                          <button type="button" className="landing-industry-secondary" onClick={undo}>Undo booking</button>
                          <Button type="button" className="landing-cta primary" onClick={() => resetSelection(sector)}>Book another</Button>
                        </>
                      ) : (
                        <>
                          <button type="button" className="landing-industry-secondary" onClick={() => setStage('select')}>Change details</button>
                          <Button type="button" className="landing-cta primary" onClick={confirm}>Confirm booking</Button>
                        </>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          </TabsContent>
        </Tabs>
        <p className="landing-widget-note">
          Sample data only.{' '}
          <button type="button" className="landing-open-widget" onClick={() => { demo.resetBookingForm(); demo.setWidgetOpen(true) }}>Open the website widget</button>
        </p>
      </div>
    </section>
  )
}
