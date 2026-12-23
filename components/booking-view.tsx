'use client'

import * as React from 'react'
import Link from 'next/link'
import { ArrowLeft, ArrowRight, CalendarDays, Check, ChevronLeft, ChevronRight, Clock3, Globe, MapPin } from 'lucide-react'
import { BusinessMark, DaymarkMark, HillsArt } from '@/components/brand'
import { StatusBadge } from '@/components/status'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { DEMO_DATE } from '@/lib/daymark-types'
import { formatClock, formatLongDate, formatRange } from '@/lib/format'
import { contrastText, interpolate, normalizeWidgetConfig, validateAnswers, type WidgetConfig, type WidgetField } from '@/lib/widget-config'

export type BookingService = {
  id: string
  name: string
  duration: number
  description: string
  location: string
  meetingType: string
  colour: string
}

export type BookingBusiness = {
  name: string
  timezone: string
  timeFormat: '24 hours' | '12 hours'
  location: string
  kind: 'nursery' | 'studio'
  logoUrl?: string | null
}

export type BookingSlot = { start: string; local_date: string; local_time: string }

export type CreatedBooking = {
  id: string
  service: string
  date: string
  time: string
  duration: number
  location: string
}

/** Which step the builder preview should show. */
export type PreviewStage = 'service' | 'date' | 'details' | 'review' | 'thanks'
const stages: PreviewStage[] = ['service', 'date', 'details', 'review', 'thanks']
const stepNames = ['Service', 'Date and time', 'Your details', 'Review']

type BookingViewProps = {
  business: BookingBusiness
  config: WidgetConfig
  services: BookingService[]
  embed?: boolean
  preview?: boolean
  stage?: PreviewStage
  demoLabel?: boolean
  loadSlots: (serviceId: string, from: string, to: string) => Promise<BookingSlot[]>
  confirmBooking: (input: { service: BookingService; date: string; time: string; start: string; name: string; email: string; phone: string; answers: Record<string, unknown> }) => Promise<CreatedBooking>
  sendEnquiry?: (input: { name: string; email: string; phone: string; message: string }) => Promise<void>
  onTrack?: (name: string, serviceId?: string) => void
}

function monthDays(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate()
}

function iso(year: number, month: number, day: number) {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

function radius(corners: WidgetConfig['corners']) {
  if (corners === 'square') return { card: 8, control: 6 }
  if (corners === 'soft') return { card: 16, control: 10 }
  return { card: 24, control: 12 }
}

function fontFamily(font: WidgetConfig['font']) {
  if (font === 'serif') return 'Georgia, "Times New Roman", serif'
  if (font === 'system') return 'ui-sans-serif, system-ui, sans-serif'
  return 'var(--font-inter), Inter, sans-serif'
}

function wallStamp(date: string, time: string) {
  return `${date.replace(/-/g, '')}T${time.replace(':', '')}00`
}

function addWallMinutes(date: string, time: string, duration: number) {
  const [year, month, day] = date.split('-').map(Number)
  const [hour, minute] = time.split(':').map(Number)
  const stamp = new Date(Date.UTC(year, month - 1, day, hour, minute + duration))
  return {
    date: `${stamp.getUTCFullYear()}-${String(stamp.getUTCMonth() + 1).padStart(2, '0')}-${String(stamp.getUTCDate()).padStart(2, '0')}`,
    time: `${String(stamp.getUTCHours()).padStart(2, '0')}:${String(stamp.getUTCMinutes()).padStart(2, '0')}`,
  }
}

function downloadCalendar(service: string, date: string, time: string, duration: number, timezone: string) {
  const start = wallStamp(date, time)
  const end = addWallMinutes(date, time, duration)
  const zone = timezone || 'Europe/London'
  const ics = `BEGIN:VCALENDAR\nVERSION:2.0\nBEGIN:VEVENT\nSUMMARY:${service}\nDTSTART;TZID=${zone}:${start}\nDTEND;TZID=${zone}:${wallStamp(end.date, end.time)}\nEND:VEVENT\nEND:VCALENDAR`
  const blob = new Blob([ics], { type: 'text/calendar' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'daymark-booking.ics'
  link.click()
  URL.revokeObjectURL(url)
}

function FieldControl({ field, value, onChange, accent }: { field: WidgetField; value: unknown; onChange: (value: unknown) => void; accent: string }) {
  if (field.hidden) return null
  const label = <>{field.label}{field.required || field.system === 'name' || field.system === 'email' ? '' : field.system === 'phone' ? ' (optional)' : ''}</>
  if (field.type === 'textarea') {
    return (
      <label className="text-sm font-medium">{label}
        <Textarea className="mt-1.5 text-[#172D28]" value={String(value ?? '')} placeholder={field.placeholder} onChange={event => onChange(event.target.value)} />
        {field.help && <span className="mt-1 block text-xs font-normal text-muted-foreground">{field.help}</span>}
      </label>
    )
  }
  if (field.type === 'select') {
    return (
      <label className="text-sm font-medium">{label}
        <select className="mt-1.5 h-10 w-full rounded-[9px] border border-input bg-white px-3 text-base text-[#172D28] md:text-sm" value={String(value ?? '')} onChange={event => onChange(event.target.value)}>
          <option value="">{field.placeholder || 'Choose an option'}</option>
          {field.options.map(option => <option key={option} value={option}>{option}</option>)}
        </select>
        {field.help && <span className="mt-1 block text-xs font-normal text-muted-foreground">{field.help}</span>}
      </label>
    )
  }
  if (field.type === 'radio') {
    return (
      <fieldset>
        <legend className="text-sm font-medium">{label}</legend>
        <div className="mt-2 grid gap-2">
          {field.options.map(option => (
            <label key={option} className="flex items-center gap-2 text-sm"><input type="radio" name={field.id} checked={value === option} onChange={() => onChange(option)} style={{ accentColor: accent }} />{option}</label>
          ))}
        </div>
        {field.help && <p className="mt-1 text-xs text-muted-foreground">{field.help}</p>}
      </fieldset>
    )
  }
  if (field.type === 'checkbox') {
    const selected = Array.isArray(value) ? value.map(String) : []
    return (
      <fieldset>
        <legend className="text-sm font-medium">{label}</legend>
        <div className="mt-2 grid gap-2">
          {field.options.map(option => (
            <label key={option} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={selected.includes(option)} onChange={event => onChange(event.target.checked ? [...selected, option] : selected.filter(item => item !== option))} style={{ accentColor: accent }} />
              {option}
            </label>
          ))}
        </div>
        {field.help && <p className="mt-1 text-xs text-muted-foreground">{field.help}</p>}
      </fieldset>
    )
  }
  if (field.type === 'consent') {
    return (
      <label className="flex items-start gap-2 text-sm">
        <input className="mt-1" type="checkbox" checked={Boolean(value)} onChange={event => onChange(event.target.checked)} style={{ accentColor: accent }} />
        <span>{field.label}{field.help && <span className="mt-1 block text-xs text-muted-foreground">{field.help}</span>}</span>
      </label>
    )
  }
  const inputType = field.system === 'email' ? 'email' : field.type === 'phone' || field.system === 'phone' ? 'tel' : field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'text'
  return (
    <label className="text-sm font-medium">{label}
      <Input className="mt-1.5 text-[#172D28]" type={inputType} value={String(value ?? '')} placeholder={field.placeholder} autoComplete={field.system === 'name' ? 'name' : field.system === 'email' ? 'email' : field.system === 'phone' ? 'tel' : undefined} onChange={event => onChange(event.target.value)} />
      {field.help && <span className="mt-1 block text-xs font-normal text-muted-foreground">{field.help}</span>}
    </label>
  )
}

export function BookingView({ business, config: incoming, services, embed = false, preview = false, stage, demoLabel = false, loadSlots, confirmBooking, sendEnquiry, onTrack }: BookingViewProps) {
  const config = normalizeWidgetConfig(incoming)
  const look = radius(config.corners)
  const ink = contrastText(config.accent)
  const cover = config.coverImageUrl
  const [step, setStep] = React.useState(0)
  const [serviceId, setServiceId] = React.useState(services[0]?.id ?? '')
  const zoneNow = demoLabel ? DEMO_DATE : new Intl.DateTimeFormat('en-CA', { timeZone: business.timezone || 'Europe/London', year: 'numeric', month: '2-digit' }).format(new Date())
  const [cursor, setCursor] = React.useState({ year: Number(zoneNow.slice(0, 4)), month: Number(zoneNow.slice(5, 7)) - 1 })
  const [date, setDate] = React.useState('')
  const [time, setTime] = React.useState('')
  const [times, setTimes] = React.useState<string[]>([])
  const [slotStarts, setSlotStarts] = React.useState<Record<string, string>>({})
  const [openDates, setOpenDates] = React.useState<Record<string, boolean>>({})
  const [values, setValues] = React.useState<Record<string, unknown>>({ name: '', email: '', phone: '' })
  const [created, setCreated] = React.useState<CreatedBooking | null>(null)
  const [error, setError] = React.useState('')
  const [conflict, setConflict] = React.useState(false)
  const [takenTime, setTakenTime] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const [enquiry, setEnquiry] = React.useState(false)
  const [enquirySent, setEnquirySent] = React.useState(false)
  const [message, setMessage] = React.useState('')
  const rootRef = React.useRef<HTMLDivElement>(null)
  const service = services.find(item => item.id === serviceId) ?? services[0]
  const daysInMonth = monthDays(cursor.year, cursor.month)
  const startPad = (new Date(cursor.year, cursor.month, 1).getDay() + 6) % 7
  const monthLabel = new Date(cursor.year, cursor.month, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
  const name = String(values.name ?? '')
  const email = String(values.email ?? '')
  const phone = String(values.phone ?? '')

  React.useEffect(() => {
    if (services[0] && !services.some(item => item.id === serviceId)) setServiceId(services[0].id)
  }, [serviceId, services])

  React.useEffect(() => {
    if (preview) return
    onTrack?.('widget_opened')
  }, [onTrack, preview])

  React.useEffect(() => {
    if (!service) return
    const from = iso(cursor.year, cursor.month, 1)
    const to = iso(cursor.year, cursor.month, daysInMonth)
    let stale = false
    void loadSlots(service.id, from, to).then(slots => {
      if (stale) return
      const next: Record<string, boolean> = {}
      for (const slot of slots) next[slot.local_date] = true
      setOpenDates(next)
      setDate(current => current && next[current] ? current : Object.keys(next).sort()[0] ?? '')
    }).catch(err => { if (!stale) setError(err instanceof Error ? err.message : 'Could not load availability.') })
    return () => { stale = true }
  }, [cursor.month, cursor.year, daysInMonth, loadSlots, service])

  React.useEffect(() => {
    if (!service || !date) { setTimes([]); return }
    let stale = false
    void loadSlots(service.id, date, date).then(slots => {
      if (stale) return
      setTimes(slots.map(slot => slot.local_time))
      setSlotStarts(Object.fromEntries(slots.map(slot => [slot.local_time, slot.start])))
    }).catch(err => {
      if (stale) return
      setTimes([])
      setError(err instanceof Error ? err.message : 'Could not load availability.')
    })
    return () => { stale = true }
  }, [date, loadSlots, service])

  React.useEffect(() => {
    if (!embed || preview) return
    const node = rootRef.current
    if (!node) return
    const publish = () => window.parent.postMessage({ source: 'daymark', type: 'resize', height: Math.ceil(node.getBoundingClientRect().height) }, '*')
    publish()
    const observer = new ResizeObserver(publish)
    observer.observe(node)
    return () => observer.disconnect()
  }, [embed, preview, step, enquiry, conflict, services.length])

  const changeMonth = (by: -1 | 1) => {
    const next = new Date(cursor.year, cursor.month + by, 1)
    setCursor({ year: next.getFullYear(), month: next.getMonth() })
    setOpenDates({})
    setDate('')
    setTime('')
    setError('')
  }

  const serviceRef = React.useRef(service)
  React.useEffect(() => { serviceRef.current = service })
  React.useEffect(() => {
    if (!stage) return
    const current = serviceRef.current
    const sample = new Date()
    sample.setDate(sample.getDate() + 1)
    const sampleDate = iso(sample.getFullYear(), sample.getMonth(), sample.getDate())
    const filled = stage === 'review' || stage === 'thanks'
    setStep(stages.indexOf(stage))
    setEnquiry(false)
    setEnquirySent(false)
    setConflict(false)
    setError('')
    setValues(filled ? { name: 'Alex Morgan', email: 'alex@example.com', phone: '' } : { name: '', email: '', phone: '' })
    setTime(filled ? '10:00' : '')
    if (filled) setDate(value => value || sampleDate)
    setCreated(stage === 'thanks' ? { id: 'DM-000000', service: current?.name ?? 'Appointment', date: sampleDate, time: '10:00', duration: current?.duration ?? 30, location: current?.location ?? '' } : null)
  }, [stage])

  const continueFlow = () => {
    setError('')
    if (step === 0 && !service) {
      setError('Choose a service to continue.')
      return
    }
    if (step === 0 && service) onTrack?.('service_selected', service.id)
    if (step === 1 && (!time || !times.includes(time))) {
      setError('Choose an available time to continue.')
      return
    }
    if (step === 1) onTrack?.('slot_selected', service?.id)
    if (step === 2) onTrack?.('review_viewed', service?.id)
    if (step === 2) {
      const checked = validateAnswers(config, values)
      if (!checked.ok) {
        setError(checked.message)
        return
      }
    }
    setStep(current => current + 1)
  }

  const confirm = async () => {
    if (!service || !date || !time) return
    const checked = validateAnswers(config, values)
    if (!checked.ok) {
      setError(checked.message)
      return
    }
    setBusy(true)
    setError('')
    try {
      if (preview) {
        setCreated({ id: 'PREVIEW', service: service.name, date, time, duration: service.duration, location: service.location })
        setStep(4)
        return
      }
      const start = slotStarts[time]
      if (!start) throw new Error('That time is no longer available.')
      const booking = await confirmBooking({ service, date, time, start, name: checked.name, email: checked.email, phone: checked.phone, answers: values })
      setCreated(booking)
      setStep(4)
    } catch (err) {
      setTakenTime(time)
      setTime('')
      const message = err instanceof Error ? err.message : 'This booking could not be confirmed.'
      if (/no longer available|taken/i.test(message)) {
        setConflict(true)
        setError(message)
      } else {
        setError(message)
      }
    } finally {
      setBusy(false)
    }
  }

  const submitEnquiry = async () => {
    if (!sendEnquiry) return
    if (!name.trim() || !/^\S+@\S+\.\S+$/.test(email) || !message.trim()) {
      setError('Enter your name, email and enquiry.')
      return
    }
    try {
      if (!preview) await sendEnquiry({ name, email, phone, message })
      setEnquiry(false)
      setEnquirySent(true)
      setMessage('')
      setError('')
    } catch {
      setError('The enquiry could not be sent.')
    }
  }

  const reset = () => {
    setStep(0)
    setCreated(null)
    setValues({ name: '', email: '', phone: '' })
    setTime('')
    setConflict(false)
    setEnquirySent(false)
  }

  const primaryStyle = { background: config.accent, color: ink, borderColor: config.accent }
  const panelInk = contrastText(config.panelColor)
  const tint = `color-mix(in srgb, ${config.accent} 7%, ${config.panelColor})`
  const surface = {
    background: config.panelColor,
    color: panelInk,
    borderRadius: look.card,
    '--foreground': panelInk,
    '--muted-foreground': `color-mix(in srgb, ${panelInk} 68%, ${config.panelColor})`,
    '--border': `color-mix(in srgb, ${panelInk} 12%, ${config.panelColor})`,
  } as React.CSSProperties
  const place = business.location || service?.location
  const hills = business.kind === 'nursery'
  const bookedDate = created?.date ?? date
  const bookedTime = created?.time ?? time
  const words = {
    name: name.split(' ')[0] || 'there',
    service: created?.service ?? service?.name ?? 'appointment',
    date: bookedDate ? formatLongDate(bookedDate) : '',
    time: bookedTime ? formatClock(bookedTime, business.timeFormat) : '',
    business: business.name,
  }
  const showSide = config.layout === 'side'
  const showBanner = config.layout === 'banner'

  if (!services.length) {
    return (
      <main className={`flex items-center justify-center px-4 ${preview ? 'min-h-[480px]' : 'min-h-dvh'}`} style={{ background: config.pageBackground, fontFamily: fontFamily(config.font) }}>
        <div className="max-w-md border bg-white p-5 text-center sm:p-8" style={{ borderRadius: look.card }}>
          <DaymarkMark className="mx-auto size-10" />
          <h1 className="mt-4 text-2xl font-semibold">No services are available to book</h1>
          <p className="mt-2 text-sm text-muted-foreground">Please check back later or contact {business.name}.</p>
        </div>
      </main>
    )
  }

  return (
    <main className={`@container ${preview ? '' : 'min-h-dvh'} ${embed && !preview ? '' : 'px-3 py-3 sm:px-6 sm:py-10'}`} style={{ background: config.pageBackground, fontFamily: fontFamily(config.font) }}>
      <div ref={rootRef} className={`mx-auto max-w-[1000px] ${embed && !preview ? 'pb-4' : ''}`}>
        {demoLabel && <p className="mb-3 text-center text-xs text-muted-foreground">Demo booking page</p>}
        <div className="overflow-hidden border shadow-[0_1px_2px_rgba(23,45,40,0.04)]" style={surface}>
          {showBanner && (
            <div className="relative h-32 overflow-hidden border-b @3xl:h-44" style={{ background: tint }}>
              {cover ? <img src={cover} alt="" className="h-full w-full object-cover" style={{ objectPosition: config.coverPosition }} /> : hills && <HillsArt className="absolute inset-0 h-full w-full" preserveAspectRatio="xMidYMax slice" />}
            </div>
          )}
          <div className={showSide ? 'grid @3xl:grid-cols-[272px_minmax(0,1fr)]' : ''}>
            {showSide && (
              <aside className="relative hidden flex-col overflow-hidden border-r p-7 @3xl:flex" style={{ background: tint }}>
                <div className="flex items-center gap-3"><BusinessMark kind={business.kind} src={business.logoUrl} className="size-9" /><p className="font-semibold">{business.name}</p></div>
                {cover && <img src={cover} alt="" className="mt-6 aspect-[4/3] w-full object-cover" style={{ objectPosition: config.coverPosition, borderRadius: look.control }} />}
                <h1 className="mt-7 text-2xl font-semibold leading-tight tracking-tight">{step === 0 ? config.heading : service?.name}</h1>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{step === 0 ? config.intro : service?.description}</p>
                <div className="mt-5 space-y-2.5 text-sm text-muted-foreground">
                  {step > 0 && <p className="flex items-center gap-2"><Clock3 className="size-4 shrink-0" strokeWidth={1.8} />{service?.duration} minutes</p>}
                  {place && <p className="flex items-center gap-2"><MapPin className="size-4 shrink-0" strokeWidth={1.8} />{place}</p>}
                  {step > 0 && <p className="flex items-center gap-2"><Globe className="size-4 shrink-0" strokeWidth={1.8} />{business.timezone}</p>}
                </div>
                {step > 0 && step < 4 && <button onClick={() => { setStep(0); setConflict(false) }} className="mt-3 flex min-h-11 items-center gap-2 text-sm font-medium" style={{ color: config.accent }}><ArrowLeft className="size-4" />Change service</button>}
                {!cover && hills && <><div className="min-h-[190px] flex-1" /><HillsArt className="absolute inset-x-0 bottom-0 h-[190px] w-full" preserveAspectRatio="xMidYMax slice" /></>}
              </aside>
            )}
            <section className="flex min-h-0 min-w-0 flex-col p-4 sm:min-h-[560px] sm:p-5 @3xl:p-8">
              {enquirySent ? (
                <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
                  <span className="flex size-14 items-center justify-center rounded-full" style={{ background: `${config.accent}22`, color: config.accent }}><Check className="size-7" /></span>
                  <h2 className="mt-5 text-2xl font-semibold">Enquiry sent</h2>
                  <p className="mt-2 text-muted-foreground">{business.name} will follow up using the details you shared.</p>
                  <Button className="mt-6" variant="secondary" onClick={reset}>Back to booking</Button>
                </div>
              ) : enquiry ? (
                <>
                  <h2 className="text-xl font-semibold tracking-tight">Send an enquiry</h2>
                  <p className="mt-2 text-muted-foreground">Ask the team to follow up without booking a time.</p>
                  <div className="mt-5 grid gap-4">
                    <label className="text-sm font-medium">Full name<Input className="mt-1.5" value={name} onChange={event => setValues(current => ({ ...current, name: event.target.value }))} /></label>
                    <label className="text-sm font-medium">Email address<Input className="mt-1.5" type="email" value={email} onChange={event => setValues(current => ({ ...current, email: event.target.value }))} /></label>
                    <label className="text-sm font-medium">Message<Textarea className="mt-1.5" value={message} onChange={event => setMessage(event.target.value)} /></label>
                  </div>
                  {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
                  <div className="mt-auto flex justify-between border-t pt-5"><Button variant="ghost" onClick={() => setEnquiry(false)}>Back</Button><Button onClick={() => void submitEnquiry()} style={primaryStyle}>Send enquiry</Button></div>
                </>
              ) : (
                <>
                  <div className={`mb-5 flex items-center gap-2.5 ${showSide ? '@3xl:hidden' : ''}`}><BusinessMark kind={business.kind} src={business.logoUrl} /><span className="font-semibold">{business.name}</span></div>
                  {showSide && cover && step === 0 && <img src={cover} alt="" className="mb-5 h-36 w-full object-cover @3xl:hidden" style={{ objectPosition: config.coverPosition, borderRadius: look.control }} />}
                  {step === 0 && <div className={`mb-6 ${showSide ? '@3xl:hidden' : ''}`}><h1 className="text-2xl font-semibold tracking-tight">{config.heading}</h1>{config.intro && <p className="mt-1.5 text-sm text-muted-foreground">{config.intro}</p>}</div>}
                  {step < 4 && !conflict && (
                    <div className="mb-6" role="group" aria-label={`Step ${step + 1} of 4: ${stepNames[step]}`}>
                      <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">{stepNames.map((label, index) => <span key={label} className="h-1 rounded-full bg-border" style={index <= step ? { background: config.accent } : undefined} />)}</div>
                      <p className="mt-2.5 text-xs text-muted-foreground">Step {step + 1} of 4</p>
                    </div>
                  )}
                  {step === 0 && (
                    <>
                      <h2 className="text-xl font-semibold tracking-tight">{config.serviceHeading}</h2>
                      <div className="mb-6 mt-4 space-y-2.5">
                        {services.map(item => (
                          <button key={item.id} onClick={() => setServiceId(item.id)} className="flex w-full items-start gap-3 border p-4 text-left" style={{ borderRadius: look.control, borderColor: serviceId === item.id ? config.accent : 'var(--border)', background: serviceId === item.id ? `${config.accent}12` : undefined }}>
                            <span className="mt-1 flex size-10 items-center justify-center" style={{ borderRadius: look.control, background: `${item.colour}22`, color: item.colour }}><CalendarDays className="size-5" /></span>
                            <span className="flex-1"><span className="block font-semibold">{item.name}</span><span className="mt-1 block text-sm text-muted-foreground">{item.description}</span>{config.showServiceDetails && <span className="mt-2 flex gap-3 text-sm text-muted-foreground"><span>{item.duration} min</span><span>{item.meetingType}</span></span>}</span>
                            <span className="mt-2 size-4 rounded-full border" style={serviceId === item.id ? { borderColor: config.accent, background: config.accent } : undefined} />
                          </button>
                        ))}
                      </div>
                      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t pt-5">{sendEnquiry && <button className="min-h-11 text-sm font-medium" style={{ color: config.accent }} onClick={() => setEnquiry(true)}>Send an enquiry instead</button>}<Button className="ml-auto" onClick={continueFlow} style={primaryStyle}>{config.buttonLabel} <ArrowRight data-icon="inline-end" /></Button></div>
                    </>
                  )}
                  {step === 1 && !conflict && (
                    <>
                      <div className="mb-5"><h2 className="text-xl font-semibold tracking-tight">{config.dateHeading}</h2><p className={`mt-1 text-sm text-muted-foreground ${showSide ? '@3xl:hidden' : ''}`}>{service?.name} · {service?.duration} min · {business.timezone}</p></div>
                      <div className="mb-6 grid gap-6 @3xl:grid-cols-[minmax(0,1fr)_190px]">
                        <div>
                          <div className="mb-2 flex items-center justify-between"><h3 className="font-semibold">{monthLabel}</h3><div className="flex"><Button variant="ghost" size="icon" aria-label="Previous month" onClick={() => changeMonth(-1)}><ChevronLeft /></Button><Button variant="ghost" size="icon" aria-label="Next month" onClick={() => changeMonth(1)}><ChevronRight /></Button></div></div>
                          <div className="grid grid-cols-7 gap-y-1 gap-x-1 text-center text-xs text-muted-foreground">{['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map(label => <span key={label} className="py-1">{label}</span>)}{Array.from({ length: startPad }, (_, index) => <span key={`pad-${index}`} />)}{Array.from({ length: daysInMonth }, (_, index) => {
                            const day = index + 1
                            const key = iso(cursor.year, cursor.month, day)
                            const open = Boolean(openDates[key])
                            return <button key={key} disabled={!open} onClick={() => { if (key !== date) setTimes([]); setDate(key); setTime('') }} className="mx-auto flex aspect-square w-full max-w-11 items-center justify-center text-sm" style={{ borderRadius: look.control, background: date === key ? config.accent : open ? `${config.accent}14` : undefined, color: date === key ? ink : open ? config.accent : undefined, fontWeight: date === key || open ? 600 : 400, opacity: open ? 1 : 0.4 }}>{day}</button>
                          })}</div>
                        </div>
                        <div>
                          <h3 className="font-semibold">{date ? new Date(`${date}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }) : 'Choose a date'}</h3>
                          <p className="mt-1 text-sm text-muted-foreground">{times.length ? 'Choose a start time' : date ? (openDates[date] ? 'Loading times…' : 'No times are open on this date.') : 'Days with open times are highlighted.'}</p>
                          <div className="mt-3 grid grid-cols-2 gap-2 p-0.5 @3xl:max-h-[320px] @3xl:grid-cols-1 @3xl:overflow-y-auto">
                            {times.map(slot => <button key={slot} onClick={() => setTime(slot)} className="min-h-11 border text-sm" style={{ borderRadius: look.control, borderColor: time === slot ? config.accent : 'var(--border)', background: time === slot ? `${config.accent}14` : undefined, color: time === slot ? config.accent : undefined }}>{time === slot && <Check className="mr-1 inline size-4" />}{formatClock(slot, business.timeFormat)}</button>)}
                          </div>
                        </div>
                      </div>
                      {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
                      <div className="sticky bottom-0 z-10 mt-auto flex flex-wrap items-center justify-between gap-3 border-t py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pt-5" style={{ background: config.panelColor }}>
                        <p className="text-sm">{time ? formatRange(time, service?.duration ?? 30, business.timeFormat) : 'Choose a time'}</p>
                        <div className="flex gap-2"><Button variant="secondary" onClick={() => setStep(0)}>Back</Button><Button onClick={continueFlow} disabled={!time} style={primaryStyle}>{config.continueLabel} <ArrowRight data-icon="inline-end" /></Button></div>
                      </div>
                    </>
                  )}
                  {step === 2 && (
                    <>
                      <h2 className="text-xl font-semibold tracking-tight">{config.detailsHeading}</h2>
                      <p className="mt-2 text-muted-foreground">{config.detailsIntro}</p>
                      <div className="mb-6 mt-5 grid gap-4">
                        {config.fields.map(field => <FieldControl key={field.id} field={field} value={values[field.id]} accent={config.accent} onChange={value => setValues(current => ({ ...current, [field.id]: value }))} />)}
                      </div>
                      {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
                      <div className="mt-auto flex flex-wrap justify-between gap-2 border-t pt-5"><Button variant="ghost" onClick={() => setStep(1)}><ArrowLeft data-icon="inline-start" />Back</Button><Button onClick={continueFlow} style={primaryStyle}>{config.reviewLabel} <ArrowRight data-icon="inline-end" /></Button></div>
                    </>
                  )}
                  {step === 3 && !conflict && (
                    <>
                      <h2 className="text-xl font-semibold tracking-tight">{config.reviewHeading}</h2>
                      <p className="mt-2 text-muted-foreground">Check the details before confirming. {business.name} will receive the details you entered.</p>
                      <div className="mt-6 border p-5" style={{ borderRadius: look.control }}>
                        <dl className="space-y-2 text-sm"><div className="flex flex-col gap-0.5 sm:flex-row sm:justify-between sm:gap-4"><dt className="text-muted-foreground">Service</dt><dd className="sm:text-right">{service?.name} · {service?.duration} minutes</dd></div><div className="flex flex-col gap-0.5 sm:flex-row sm:justify-between sm:gap-4"><dt className="text-muted-foreground">Date</dt><dd className="sm:text-right">{date && formatLongDate(date)}</dd></div><div className="flex flex-col gap-0.5 sm:flex-row sm:justify-between sm:gap-4"><dt className="text-muted-foreground">Time</dt><dd className="sm:text-right">{formatRange(time, service?.duration ?? 30, business.timeFormat)} · {business.timezone}</dd></div><div className="flex flex-col gap-0.5 sm:flex-row sm:justify-between sm:gap-4"><dt className="text-muted-foreground">Location</dt><dd className="break-words sm:text-right">{business.location || service?.location}</dd></div></dl>
                      </div>
                      <div className="mb-6 mt-3 border p-5" style={{ borderRadius: look.control }}>
                        <p className="break-words text-sm">{name} · {email}{phone ? ` · ${phone}` : ''}</p>
                        <ul className="mt-3 space-y-1 text-sm text-muted-foreground">
                          {config.fields.filter(field => !field.system && !field.hidden && values[field.id] != null && values[field.id] !== '' && values[field.id] !== false).map(field => (
                            <li key={field.id}><span className="font-medium text-foreground">{field.label}:</span> {Array.isArray(values[field.id]) ? (values[field.id] as string[]).join(', ') : typeof values[field.id] === 'boolean' ? (values[field.id] ? 'Yes' : 'No') : String(values[field.id])}</li>
                          ))}
                        </ul>
                      </div>
                      {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
                      <div className="mt-auto flex flex-wrap justify-between gap-2 border-t pt-5"><Button variant="ghost" onClick={() => setStep(2)}><ArrowLeft data-icon="inline-start" />Back</Button><Button onClick={() => void confirm()} disabled={busy} style={primaryStyle}>{busy ? 'Confirming…' : <><Check data-icon="inline-start" />{config.confirmLabel}</>}</Button></div>
                    </>
                  )}
                  {conflict && (
                    <>
                      <h2 className="text-xl font-semibold tracking-tight">Choose another time</h2>
                      <p className="mt-4 p-4 text-sm" style={{ borderRadius: look.control, background: '#FFF6E7', color: '#815119' }}>Someone booked {takenTime ? formatClock(takenTime, business.timeFormat) : 'that time'} while you were reviewing. Your contact details are saved.</p>
                      {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
                      <div className="mt-4 grid grid-cols-2 gap-2">{times.map(slot => <button key={slot} onClick={() => setTime(slot)} className="min-h-11 border text-sm" style={{ borderRadius: look.control, borderColor: time === slot ? config.accent : 'var(--border)', background: time === slot ? `${config.accent}14` : undefined }}>{formatClock(slot, business.timeFormat)}</button>)}</div>
                      <div className="mt-auto flex justify-between border-t pt-5"><Button variant="ghost" onClick={() => { setConflict(false); setStep(2) }}>Back</Button><Button disabled={!time} onClick={() => { setConflict(false); setStep(3) }} style={primaryStyle}>Review new time</Button></div>
                    </>
                  )}
                  {step === 4 && (
                    <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
                      {config.thankYouImageUrl && <img src={config.thankYouImageUrl} alt="" className="mb-6 h-40 w-full max-w-md object-cover" style={{ borderRadius: look.control }} />}
                      <span className="flex size-14 items-center justify-center rounded-full" style={{ background: `${config.accent}22`, color: config.accent }}><Check className="size-7" /></span>
                      <h2 className="mt-5 text-2xl font-semibold">{interpolate(config.thankYouHeading, { ...words, service: words.service.toLowerCase() })}</h2>
                      <p className="mt-2 max-w-md text-muted-foreground">{interpolate(config.thankYouMessage, words)}</p>
                      {config.showSummary && (
                        <div className="mt-6 w-full max-w-md border p-5 text-left" style={{ borderRadius: look.control }}>
                          <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-semibold">{created?.service}</p><StatusBadge status="Confirmed" /></div>
                          <p className="mt-3 text-sm text-muted-foreground">{created?.date ? formatLongDate(created.date) : ''} · {created?.time ? formatClock(created.time, business.timeFormat) : ''}</p>
                        </div>
                      )}
                      {config.showReference && <p className="mt-4 text-sm text-muted-foreground">Booking reference <span className="font-medium text-foreground">{created?.id}</span></p>}
                      <div className="mt-6 flex flex-wrap justify-center gap-2">
                        {config.showCalendar && created && <Button onClick={() => downloadCalendar(created.service, created.date, created.time, created.duration, business.timezone)} style={primaryStyle}>Add to calendar</Button>}
                        {config.customButtonLabel && config.customButtonUrl && <a href={config.customButtonUrl} target={preview ? '_blank' : embed ? '_top' : undefined} rel="noreferrer" className="dm-action secondary">{config.customButtonLabel}</a>}
                        <Button variant="secondary" onClick={reset}>Done</Button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </section>
          </div>
        </div>
        {config.showBranding && <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">Powered by <Link href="/" target={preview || embed ? '_blank' : undefined} className="inline-flex items-center gap-1 font-semibold"><DaymarkMark className="size-4" />Daymark</Link></p>}
      </div>
    </main>
  )
}
