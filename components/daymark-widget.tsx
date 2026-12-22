'use client'

import * as React from 'react'
import Link from 'next/link'
import { ArrowLeft, ArrowRight, CalendarDays, Check, ChevronLeft, ChevronRight, Clock3, Globe, MapPin } from 'lucide-react'
import { DaymarkMark, HillsArt, StudioMark, WillowMark } from '@/components/brand'
import { StatusBadge } from '@/components/status'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { addMinutes, daySlots } from '@/lib/availability'
import { useDaymark } from '@/lib/daymark-store'
import type { Booking } from '@/lib/daymark-types'

export default function DaymarkWidget({ slug = 'willow-nursery' }: { slug?: string }) {
  const { workspaces, switchWorkspace, workspace, serviceList, widgetSettings, availability, getAvailableTimes, isSlotAvailable, addBooking } = useDaymark()
  const match = workspaces.find(item => item.slug === slug)
  React.useEffect(() => { if (match && match.id !== workspace.id) switchWorkspace(match.id) }, [match, switchWorkspace, workspace.id])

  const services = serviceList.filter(service => service.active && service.channels.website)
  const [step, setStep] = React.useState(0)
  const [serviceName, setServiceName] = React.useState(services[0]?.name ?? '')
  const [date, setDate] = React.useState('2027-01-22')
  const [time, setTime] = React.useState('10:30')
  const [name, setName] = React.useState('')
  const [email, setEmail] = React.useState('')
  const [phone, setPhone] = React.useState('+44 ')
  const [created, setCreated] = React.useState<Booking | null>(null)
  const [error, setError] = React.useState('')
  const [conflict, setConflict] = React.useState(false)
  const [takenTime, setTakenTime] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const [conflictDemoUsed, setConflictDemoUsed] = React.useState(false)
  const [conflictQuery, setConflictQuery] = React.useState(false)
  const conflictDemo = conflictQuery && !conflictDemoUsed
  const service = services.find(item => item.name === serviceName) ?? services[0]
  const times = service ? getAvailableTimes(date, service.name) : []
  const slotChoices = service ? daySlots(availability, date, service.duration) : []
  const daysInMonth = 31
  const startPad = 4
  const BusinessMark = workspace.kind === 'studio' ? StudioMark : WillowMark

  React.useEffect(() => {
    setConflictQuery(new URLSearchParams(window.location.search).get('conflict') === '1')
  }, [])

  React.useEffect(() => {
    if (services[0] && !services.some(item => item.name === serviceName)) setServiceName(services[0].name)
  }, [serviceName, services])

  const continueFlow = () => {
    setError('')
    if (step === 2 && (!name.trim() || !/^\S+@\S+\.\S+$/.test(email))) {
      setError('Enter your name and a complete email address.')
      return
    }
    if (step === 1 && (!time || !times.includes(time))) {
      setError('Choose an available time to continue.')
      return
    }
    setStep(current => current + 1)
  }

  const confirm = async () => {
    if (!service) return
    setBusy(true)
    setError('')
    if (conflictDemo && isSlotAvailable(date, service.name, time)) {
      await addBooking({ name: 'Jamie Cole', email: 'jamie.cole@example.com', phone: '+44 7700 900200', service: service.name, date, time, duration: service.duration, source: 'Website', location: service.location }, 'Website')
      setConflictDemoUsed(true)
      setTakenTime(time)
      setConflict(true)
      setBusy(false)
      setTime('')
      return
    }
    const stillOpen = isSlotAvailable(date, service.name, time)
    if (!stillOpen) {
      setTakenTime(time)
      setConflict(true)
      setBusy(false)
      setTime('')
      return
    }
    try {
      const booking = await addBooking({ name: name.trim(), email: email.trim(), phone, service: service.name, date, time, duration: service.duration, source: 'Website', location: service.location }, 'Website')
      setCreated(booking)
      setDate(booking.date)
      setTime(booking.time)
      setStep(4)
    } catch (err) {
      setTakenTime(time)
      setTime('')
      setConflict(true)
      setError(err instanceof Error ? err.message : 'That time has just been taken.')
    } finally {
      setBusy(false)
    }
  }

  if (!match) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-background px-6">
        <div className="max-w-md rounded-[18px] border border-border bg-white p-8 text-center">
          <DaymarkMark className="mx-auto size-10" />
          <h1 className="mt-4 text-2xl font-semibold">This booking page is not available</h1>
          <p className="mt-2 text-sm text-muted-foreground">Check the link, or open the Willow Nursery demo booking page.</p>
          <Link href="/book/willow-nursery" className="mt-5 inline-flex min-h-11 items-center font-semibold text-primary">Open Willow Nursery booking</Link>
        </div>
      </main>
    )
  }

  if (match.id !== workspace.id) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-background px-6">
        <p className="text-sm text-muted-foreground">Loading booking page…</p>
      </main>
    )
  }

  return (
    <main className="min-h-dvh bg-background px-3 py-3 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-[1120px]">
        <div className="overflow-hidden rounded-[24px] border border-border bg-white shadow-[0_14px_50px_rgba(23,45,40,0.05)]">
          <div className="grid lg:grid-cols-[300px_1fr]">
            <aside className="relative hidden min-h-[640px] flex-col overflow-hidden bg-[#EAF4ED] p-8 lg:flex">
              <div className="relative z-10 flex items-center gap-3"><BusinessMark className="size-11" /><p className="text-lg font-semibold">{widgetSettings.businessName}</p></div>
              <div className="relative z-10 mt-10">
                {step === 0 ? <><h1 className="text-[32px] font-semibold leading-tight tracking-tight">{widgetSettings.heading}</h1><p className="mt-3 text-[#48675C]">Choose a service and a time that works for you.</p></> : <><h1 className="text-[28px] font-semibold">{service?.name}</h1><p className="mt-3 text-[#48675C]">{service?.description}</p></>}
                <div className="mt-6 space-y-3 text-sm text-[#315F50]">
                  {step > 0 && <p className="flex items-center gap-2"><Clock3 className="size-4" strokeWidth={1.8} />{service?.duration} minutes</p>}
                  <p className="flex items-center gap-2"><MapPin className="size-4" strokeWidth={1.8} />{service?.location ?? workspace.profile.location}</p>
                </div>
                {step > 0 && step < 4 && <button onClick={() => { setStep(0); setConflict(false) }} className="mt-5 flex min-h-11 items-center gap-2 font-medium text-primary"><ArrowLeft className="size-4" />Change service</button>}
              </div>
              <HillsArt className="absolute inset-x-0 bottom-0 h-[230px] w-full" />
            </aside>
            <section className="flex min-h-[calc(100dvh-24px)] min-w-0 flex-col p-4 sm:min-h-[640px] sm:p-8">
              <div className="mb-4 flex items-center justify-between lg:hidden"><div className="flex items-center gap-2"><BusinessMark /><span className="font-semibold">{widgetSettings.businessName}</span></div><span className="text-sm text-muted-foreground">{Math.min(step + 1, 4)} of 4</span></div>
              {step < 4 && (
                <div className="mb-8 hidden items-center gap-2 lg:flex" aria-label="Booking progress">
                  {['Service', 'Date & time', 'Your details', 'Review'].map((label, index) => (
                    <React.Fragment key={label}>
                      <div className="flex items-center gap-2"><span className={`flex size-8 items-center justify-center rounded-full text-sm font-semibold ${step > index ? 'bg-[#DDF3EA] text-primary' : step === index ? 'bg-primary text-white' : 'bg-muted text-muted-foreground'}`}>{step > index ? <Check className="size-4" /> : index + 1}</span><span className={`text-sm ${step >= index ? 'text-primary' : 'text-muted-foreground'}`}>{label}</span></div>
                      {index < 3 && <span className="h-px flex-1 bg-border" />}
                    </React.Fragment>
                  ))}
                </div>
              )}
              {step < 4 && <div className="mb-4 h-1 rounded bg-muted lg:hidden"><div className="h-1 rounded bg-primary" style={{ width: `${((step + 1) / 4) * 100}%` }} /></div>}

              {step === 0 && (
                <>
                  <h2 className="text-2xl font-semibold">Choose a service</h2>
                  <div className="mt-6 space-y-3">
                    {services.map(item => (
                      <button key={item.id} onClick={() => setServiceName(item.name)} className={`flex w-full items-start gap-3 rounded-xl border p-4 text-left ${serviceName === item.name ? 'border-primary bg-[#F3FAF6]' : 'hover:bg-muted'}`}>
                        <span className="mt-1 flex size-10 items-center justify-center rounded-xl" style={{ background: `${item.colour}22`, color: item.colour }}><CalendarDays className="size-5" /></span>
                        <span className="flex-1"><span className="block font-semibold">{item.name}</span><span className="mt-1 block text-sm text-muted-foreground">{item.description}</span><span className="mt-2 flex gap-3 text-sm text-muted-foreground"><span>{item.duration} min</span><span>{item.meetingType}</span></span></span>
                        <span className={`mt-2 size-4 rounded-full border ${serviceName === item.name ? 'border-primary bg-primary' : ''}`} />
                      </button>
                    ))}
                  </div>
                  <div className="mt-auto flex items-center justify-between border-t pt-5"><p className="flex items-center gap-2 text-sm text-muted-foreground"><Clock3 className="size-4" />{service?.duration} minutes</p><Button onClick={continueFlow} style={{ background: widgetSettings.accent }}>{widgetSettings.buttonText} <ArrowRight data-icon="inline-end" /></Button></div>
                </>
              )}

              {step === 1 && !conflict && (
                <>
                  <div className="mb-4 flex items-start justify-between gap-3 sm:mb-6"><div><h2 className="text-2xl font-semibold">Choose a date and time</h2><p className="mt-1 text-sm text-muted-foreground lg:hidden">{service?.name} · {service?.duration} min · London (GMT)</p></div><span className="hidden items-center gap-2 text-sm text-muted-foreground sm:flex"><Globe className="size-4" />London (GMT)</span></div>
                  <div className="grid gap-4 lg:grid-cols-[1.1fr_.9fr] lg:gap-6">
                    <div>
                      <div className="mb-2 flex items-center justify-between sm:mb-4"><h3 className="font-semibold">January 2027</h3><div className="flex"><Button variant="ghost" size="icon" aria-label="Previous month" disabled><ChevronLeft /></Button><Button variant="ghost" size="icon" aria-label="Next month" disabled><ChevronRight /></Button></div></div>
                      <div className="grid grid-cols-7 gap-y-1 text-center text-xs text-muted-foreground">{['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map(label => <span key={label} className="py-1">{label}</span>)}{Array.from({ length: startPad }, (_, index) => <span key={`pad-${index}`} />)}{Array.from({ length: daysInMonth }, (_, index) => {
                        const day = index + 1
                        const key = `2027-01-${String(day).padStart(2, '0')}`
                        const open = service ? getAvailableTimes(key, service.name).length > 0 : false
                        return <button key={key} disabled={!open} onClick={() => { setDate(key); setTime('') }} className={`mx-auto flex size-11 items-center justify-center rounded-xl text-sm ${date === key ? 'bg-primary font-semibold text-white' : open ? 'bg-[#EFF7F3] font-medium text-primary' : 'text-muted-foreground/40'}`}>{day}</button>
                      })}</div>
                    </div>
                    <div>
                      <h3 className="font-semibold">{new Date(`${date}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</h3>
                      <p className="mt-1 text-sm text-muted-foreground">Choose a start time</p>
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        {slotChoices.map(slot => {
                          const open = times.includes(slot)
                          return <button key={slot} disabled={!open} onClick={() => setTime(slot)} className={`min-h-11 rounded-xl border text-sm ${!open ? 'bg-muted text-muted-foreground line-through' : time === slot ? 'border-primary bg-accent text-primary' : ''}`}>{time === slot && open && <Check className="mr-1 inline size-4" />}{slot}</button>
                        })}
                      </div>
                    </div>
                  </div>
                  {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
                  <div className="sticky bottom-0 z-10 mt-auto flex items-center justify-between gap-3 border-t bg-white py-3 sm:pt-5">
                    <p className="text-sm">{time ? `${new Date(`${date}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}, ${time} – ${addMinutes(time, service?.duration ?? 30)}` : 'Choose a time'}</p>
                    <div className="flex gap-2"><Button variant="secondary" className="hidden sm:inline-flex" onClick={() => setStep(0)}>Back</Button><Button onClick={continueFlow} disabled={!time}>Continue <ArrowRight data-icon="inline-end" /></Button></div>
                  </div>
                </>
              )}

              {step === 2 && (
                <>
                  <h2 className="text-2xl font-semibold">Your details</h2>
                  <p className="mt-2 text-muted-foreground">Enter the contact details of the adult attending.</p>
                  <div className="mt-5 flex items-center justify-between rounded-xl bg-[#F8FAF9] p-4"><div><p className="font-medium">{service?.name}</p><p className="text-sm text-muted-foreground">{new Date(`${date}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })} · {time} GMT</p></div><button className="text-sm font-semibold text-primary" onClick={() => setStep(1)}>Change time</button></div>
                  <div className="mt-5 grid gap-4">
                    <label className="text-sm font-medium">Full name<Input className="mt-1.5" value={name} onChange={event => setName(event.target.value)} autoComplete="name" /></label>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <label className="text-sm font-medium">Email address<Input className="mt-1.5" type="email" value={email} onChange={event => setEmail(event.target.value)} autoComplete="email" /></label>
                      <label className="text-sm font-medium">Phone number (optional)<Input className="mt-1.5" value={phone} onChange={event => setPhone(event.target.value)} autoComplete="tel" /></label>
                    </div>
                  </div>
                  <p className="mt-4 rounded-xl bg-[#F0F7F4] p-3 text-sm text-[#355D50]">We’ll use these details to contact you about your visit.</p>
                  {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
                  <div className="mt-auto flex justify-between border-t pt-5"><Button variant="ghost" onClick={() => setStep(1)}><ArrowLeft data-icon="inline-start" />Back</Button><Button onClick={continueFlow}>Review booking <ArrowRight data-icon="inline-end" /></Button></div>
                </>
              )}

              {step === 3 && !conflict && (
                <>
                  <h2 className="text-2xl font-semibold">Review your booking</h2>
                  <p className="mt-2 text-muted-foreground">Check the details before confirming your {service?.name.toLowerCase()} booking.</p>
                  <div className="mt-6 rounded-xl border p-5">
                    <div className="mb-3 flex items-center justify-between"><p className="font-semibold">Appointment</p><button className="text-sm font-semibold text-primary" onClick={() => setStep(0)}>Edit</button></div>
                    <dl className="space-y-2 text-sm"><div className="flex justify-between"><dt className="text-muted-foreground">Service</dt><dd>{service?.name} · {service?.duration} minutes</dd></div><div className="flex justify-between"><dt className="text-muted-foreground">Date</dt><dd>{new Date(`${date}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</dd></div><div className="flex justify-between"><dt className="text-muted-foreground">Time</dt><dd>{time} – {addMinutes(time, service?.duration ?? 30)} GMT</dd></div><div className="flex justify-between"><dt className="text-muted-foreground">Location</dt><dd>{service?.location}</dd></div></dl>
                  </div>
                  <div className="mt-4 rounded-xl border p-5"><div className="mb-3 flex items-center justify-between"><p className="font-semibold">Your details</p><button className="text-sm font-semibold text-primary" onClick={() => setStep(2)}>Edit</button></div><p className="text-sm">{name} · {email}</p></div>
                  <div className="mt-auto flex justify-between border-t pt-5"><Button variant="ghost" onClick={() => setStep(2)}><ArrowLeft data-icon="inline-start" />Back</Button><Button onClick={confirm} disabled={busy} aria-busy={busy}>{busy ? 'Confirming…' : <><Check data-icon="inline-start" />Confirm booking</>}</Button></div>
                </>
              )}

              {conflict && (
                <>
                  <h2 className="text-2xl font-semibold">Choose another time</h2>
                  <p className="mt-4 rounded-xl bg-[#FFF6E7] p-4 text-sm text-[#815119]">Someone booked {takenTime || 'that time'} while you were reviewing. Your contact details are saved. Choose another available time below.</p>
                  <div className="mt-5 flex items-center justify-between"><h3 className="font-semibold">{new Date(`${date}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</h3><button className="text-sm font-semibold text-primary" onClick={() => { setConflict(false); setStep(1) }}>Change date</button></div>
                  <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">{slotChoices.map(slot => { const open = times.includes(slot); return <button key={slot} disabled={!open} onClick={() => setTime(slot)} className={`min-h-11 rounded-xl border text-sm ${!open ? 'bg-muted line-through' : time === slot ? 'border-primary bg-accent text-primary' : ''}`}>{time === slot && open && '✓ '}{slot}</button> })}</div>
                  {time && <p className="mt-4 rounded-xl bg-[#F8FAF9] p-4 text-sm">{time} – {addMinutes(time, service?.duration ?? 30)} GMT<br />{service?.name} · {service?.duration} minutes</p>}
                  <div className="mt-auto flex justify-between border-t pt-5"><Button variant="ghost" onClick={() => { setConflict(false); setStep(2) }}>Back</Button><Button disabled={!time} onClick={() => { setConflict(false); setStep(3) }}>Review new time</Button></div>
                </>
              )}

              {step === 4 && (
                <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
                  <span className="flex size-14 items-center justify-center rounded-full bg-[#DDF3EA] text-primary"><Check className="size-7" /></span>
                  <h2 className="mt-5 text-2xl font-semibold">Your {(created?.service ?? service?.name ?? 'appointment').toLowerCase()} is booked, {name.split(' ')[0] || 'there'}.</h2>
                  <p className="mt-2 text-muted-foreground">We look forward to seeing you at {widgetSettings.businessName}.</p>
                  <div className="mt-6 w-full max-w-md rounded-xl border p-5 text-left">
                    <div className="flex items-center justify-between"><p className="font-semibold">{created?.service ?? service?.name}</p><StatusBadge status="Confirmed" /></div>
                    <p className="mt-3 text-sm text-muted-foreground">{new Date(`${created?.date ?? date}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
                    <p className="mt-2 text-sm text-muted-foreground">{created?.time ?? time} – {addMinutes(created?.time ?? time, created?.duration ?? service?.duration ?? 30)} GMT</p>
                    <p className="mt-2 text-sm text-muted-foreground">{created?.location ?? service?.location}</p>
                    <p className="mt-4 flex justify-between text-sm"><span>Booking reference</span><span className="font-medium">{created?.id}</span></p>
                  </div>
                  <div className="mt-6 flex gap-2"><Button onClick={() => toastCalendar(created?.service ?? service?.name ?? '', created?.date ?? date, created?.time ?? time)}>Download calendar file</Button><Button variant="secondary" onClick={() => { setStep(0); setCreated(null); setName(''); setEmail(''); setPhone('+44 '); setDate('2027-01-22'); setTime('10:30'); setConflict(false); setTakenTime(''); setError('') }}>Done</Button></div>
                </div>
              )}
            </section>
          </div>
        </div>
        {widgetSettings.showDaymarkBranding && <p className="mt-3 flex items-center justify-center gap-2 text-sm text-muted-foreground sm:mt-5">Powered by <Link href="/" className="inline-flex items-center gap-1.5 font-semibold text-primary"><DaymarkMark className="size-4" />Daymark</Link></p>}
      </div>
    </main>
  )
}

function toastCalendar(service: string, date: string, time: string) {
  const stamp = `${date.replace(/-/g, '')}T${time.replace(':', '')}00`
  const ics = `BEGIN:VCALENDAR\nVERSION:2.0\nBEGIN:VEVENT\nSUMMARY:${service}\nDTSTART:${stamp}\nEND:VEVENT\nEND:VCALENDAR`
  const blob = new Blob([ics], { type: 'text/calendar' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'daymark-booking.ics'
  link.click()
  URL.revokeObjectURL(url)
}
