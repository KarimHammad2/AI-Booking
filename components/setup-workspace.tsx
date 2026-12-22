'use client'

import * as React from 'react'
import Link from 'next/link'
import { CalendarDays, Check, Clock3, Copy, DoorOpen, Link2, MapPin, Monitor, Pencil, Phone, Plus, Smartphone } from 'lucide-react'
import { toast } from 'sonner'
import { BusinessMark, DaymarkMark } from '@/components/brand'
import { StatusBadge } from '@/components/status'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { useDaymark } from '@/lib/daymark-store'
import type { DateOverride, DaymarkService } from '@/lib/daymark-types'

const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const colours = ['#279271', '#2F80ED', '#9781DB', '#D4537E', '#E09B51']

export function SetupWorkspace({ page, onNavigate }: { page: string; onNavigate: (page: string) => void }) {
  if (page === 'Services') return <ServicesPage onNavigate={onNavigate} />
  if (page === 'Availability') return <AvailabilityPage />
  if (page === 'Booking widget') return <WidgetPage />
  if (page === 'Integrations') return <IntegrationsPage />
  if (page === 'Settings') return <SettingsPage onNavigate={onNavigate} />
  return null
}

function ServicesPage({ onNavigate }: { onNavigate: (page: string) => void }) {
  const { serviceList, saveServices, workspace } = useDaymark()
  const [editing, setEditing] = React.useState<DaymarkService | null>(null)
  const IconFor = (service: DaymarkService) => service.meetingType === 'By phone' ? Phone : service.name.includes('Settling') ? DoorOpen : CalendarDays

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="page-title">Services</h1><p className="mt-1 text-muted-foreground">Choose which appointments customers and AI assistants can book.</p></div>
        <Button onClick={() => setEditing({ id: `svc-${Date.now()}`, name: '', duration: 30, location: workspace.profile.location, description: '', meetingType: 'In person', colour: '#279271', active: true, channels: { website: true, ai: true, staff: true } })}><Plus data-icon="inline-start" />New service</Button>
      </div>
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {serviceList.map(service => {
          const Icon = IconFor(service)
          return (
            <article key={service.id} className="panel p-6">
              <div className="flex items-start justify-between">
                <span className="flex size-10 items-center justify-center rounded-xl" style={{ background: `${service.colour}22`, color: service.colour }}><Icon className="size-5" strokeWidth={1.8} /></span>
                <StatusBadge status={service.active ? 'Active' : 'Inactive'} />
              </div>
              <h2 className="mt-4 text-lg font-semibold">{service.name}</h2>
              <p className="mt-2 min-h-12 text-sm leading-relaxed text-muted-foreground">{service.description}</p>
              <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground"><Clock3 className="size-4" strokeWidth={1.8} />{service.duration} minutes</p>
              <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">{service.meetingType === 'By phone' ? <Phone className="size-4" strokeWidth={1.8} /> : <MapPin className="size-4" strokeWidth={1.8} />}{service.location}</p>
              <div className="mt-5 flex gap-2">
                <Button variant="secondary" onClick={() => setEditing(service)}><Pencil data-icon="inline-start" />Edit service</Button>
                <Button variant="secondary" onClick={() => { navigator.clipboard?.writeText(`https://daymark.example/book/${workspace.slug}?service=${encodeURIComponent(service.name)}`); toast('Service link copied') }}><Link2 data-icon="inline-start" />Copy link</Button>
              </div>
            </article>
          )
        })}
      </div>
      <section className="panel mt-5 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-5">
          <div><h2 className="panel-title">Booking channels</h2><p className="mt-1 text-sm text-muted-foreground">Control where each service is available.</p></div>
          <button className="text-sm font-semibold text-primary" onClick={() => onNavigate('Booking widget')}>Edit widget</button>
        </div>
        <div className="grid grid-cols-[1.4fr_1fr_1fr_1fr] bg-[#F8FAF9] px-6 py-3 text-sm text-muted-foreground"><span>Service</span><span>Website widget</span><span>AI agents</span><span>Staff</span></div>
        {serviceList.map(service => (
          <div key={service.id} className="grid grid-cols-[1.4fr_1fr_1fr_1fr] items-center border-t border-border px-6 py-4">
            <span className="flex items-center gap-2"><i className="size-2 rounded-full" style={{ background: service.colour }} />{service.name}</span>
            {(['website', 'ai', 'staff'] as const).map(channel => (
              <Switch key={channel} checked={service.channels[channel]} onCheckedChange={checked => saveServices(serviceList.map(item => item.id === service.id ? { ...item, channels: { ...item.channels, [channel]: checked } } : item))} aria-label={`${service.name} ${channel}`} />
            ))}
          </div>
        ))}
      </section>
      <ServiceEditor service={editing} onClose={() => setEditing(null)} />
    </>
  )
}

function ServiceEditor({ service, onClose }: { service: DaymarkService | null; onClose: () => void }) {
  const { serviceList, saveServices } = useDaymark()
  const [draft, setDraft] = React.useState<DaymarkService | null>(service)
  const [error, setError] = React.useState('')
  React.useEffect(() => { setDraft(service); setError('') }, [service])
  if (!draft) return null
  return (
    <Sheet open={!!service} onOpenChange={open => !open && onClose()}>
      <SheetContent className="flex w-full flex-col gap-0 overflow-y-auto p-0 sm:max-w-[420px]">
        <SheetHeader className="border-b px-7 py-6"><SheetTitle className="text-[21px]">{serviceList.some(item => item.id === draft.id) ? 'Edit service' : 'New service'}</SheetTitle><SheetDescription>Changes apply to future bookings.</SheetDescription></SheetHeader>
        <div className="flex flex-1 flex-col gap-4 px-7 py-6">
          <div className="flex items-center justify-between"><span className="text-sm font-medium">Service colour</span><StatusBadge status={draft.active ? 'Active' : 'Inactive'} /></div>
          <div className="flex gap-2">{colours.map(colour => <button key={colour} aria-label={`Use colour ${colour}`} onClick={() => setDraft({ ...draft, colour })} className={`size-7 rounded-full ${draft.colour === colour ? 'ring-2 ring-offset-2 ring-primary' : ''}`} style={{ background: colour }} />)}</div>
          <label className="text-sm font-medium">Service name<Input className="mt-1.5" value={draft.name} onChange={event => setDraft({ ...draft, name: event.target.value })} /></label>
          <label className="text-sm font-medium">Description<Textarea className="mt-1.5" value={draft.description} onChange={event => setDraft({ ...draft, description: event.target.value })} /></label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-medium">Duration<Select value={String(draft.duration)} onValueChange={value => value && setDraft({ ...draft, duration: Number(value) })} itemToStringLabel={value => `${value} minutes`}><SelectTrigger className="mt-1.5 h-10 w-full"><SelectValue /></SelectTrigger><SelectContent>{[15, 30, 45, 60].map(value => <SelectItem key={value} value={String(value)}>{value} minutes</SelectItem>)}</SelectContent></Select></label>
            <label className="text-sm font-medium">Meeting type<Select value={draft.meetingType} onValueChange={value => value && setDraft({ ...draft, meetingType: value as DaymarkService['meetingType'] })}><SelectTrigger className="mt-1.5 h-10 w-full"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="In person">In person</SelectItem><SelectItem value="By phone">By phone</SelectItem></SelectContent></Select></label>
          </div>
          <label className="text-sm font-medium">Location<Input className="mt-1.5" value={draft.location} onChange={event => setDraft({ ...draft, location: event.target.value })} /></label>
          <div className="space-y-3">
            <p className="text-sm font-medium">Booking channels</p>
            <div className="flex items-center justify-between"><div><p className="text-sm font-medium">Website widget</p><p className="text-sm text-muted-foreground">Customers can book on your website.</p></div><Switch checked={draft.channels.website} onCheckedChange={checked => setDraft({ ...draft, channels: { ...draft.channels, website: checked } })} /></div>
            <div className="flex items-center justify-between"><div><p className="text-sm font-medium">AI agents</p><p className="text-sm text-muted-foreground">Allow bookings through supported assistants.</p></div><Switch checked={draft.channels.ai} onCheckedChange={checked => setDraft({ ...draft, channels: { ...draft.channels, ai: checked } })} /></div>
            <div className="flex items-center justify-between"><div><p className="text-sm font-medium">Staff</p><p className="text-sm text-muted-foreground">Allow the team to book this service.</p></div><Switch checked={draft.channels.staff} onCheckedChange={checked => setDraft({ ...draft, channels: { ...draft.channels, staff: checked } })} /></div>
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </div>
        <div className="mt-auto flex items-center justify-between border-t px-7 py-5">
          <Button variant="ghost" onClick={() => { saveServices(serviceList.filter(item => item.id !== draft.id)); onClose(); toast('Service archived') }}>Archive</Button>
          <div className="flex gap-2"><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={() => { if (!draft.name.trim()) { setError('Enter a service name.'); return } const exists = serviceList.some(item => item.id === draft.id); saveServices(exists ? serviceList.map(item => item.id === draft.id ? draft : item) : [...serviceList, draft]); onClose(); toast('Service saved') }}><Check data-icon="inline-start" />Save changes</Button></div>
        </div>
      </SheetContent>
    </Sheet>
  )
}

function AvailabilityPage() {
  const { availability, updateAvailability, serviceList } = useDaymark()
  const [draft, setDraft] = React.useState(availability)
  const [overrideOpen, setOverrideOpen] = React.useState(false)
  const [breakOpen, setBreakOpen] = React.useState(false)
  React.useEffect(() => setDraft(availability), [availability])
  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="page-title">Availability</h1><p className="mt-1 text-muted-foreground">Set your usual hours and make exceptions for specific dates.</p></div>
        <Button onClick={() => { updateAvailability(draft); toast('Availability saved') }}><Check data-icon="inline-start" />Save changes</Button>
      </div>
      <div className="grid gap-5 xl:grid-cols-[1.2fr_.8fr]">
        <section className="panel p-6">
            <div className="mb-5 flex items-center justify-between"><div><h2 className="panel-title">Weekly hours</h2><p className="text-sm text-muted-foreground">{serviceList.length === 1 ? 'This service uses these hours.' : `All ${serviceList.length} services use these hours.`}</p></div><span className="text-sm text-muted-foreground">London (GMT)</span></div>
          <div className="space-y-3">
            {days.map((day, index) => (
              <div key={day} className="flex flex-wrap items-center gap-3">
                <Switch checked={draft.daysOpen[index]} onCheckedChange={checked => setDraft({ ...draft, daysOpen: draft.daysOpen.map((value, i) => i === index ? checked : value) })} aria-label={`${day} availability`} />
                <span className="w-24 text-sm font-medium">{day}</span>
                {draft.daysOpen[index] ? <><Input className="w-28" value={draft.openingTime} onChange={event => setDraft({ ...draft, openingTime: event.target.value })} /><span className="text-muted-foreground">–</span><Input className="w-28" value={draft.closingTime} onChange={event => setDraft({ ...draft, closingTime: event.target.value })} /></> : <span className="text-sm text-muted-foreground">Unavailable</span>}
              </div>
            ))}
          </div>
          <div className="mt-5 flex items-center justify-between border-t pt-4 text-sm"><span>{draft.lunchEnabled ? `Weekday break · ${draft.lunchStart} – ${draft.lunchEnd}` : 'No weekday break'}</span><Button variant="ghost" onClick={() => setBreakOpen(value => !value)}><Pencil className="size-4" />Edit break</Button></div>
          {breakOpen && (
            <div className="mt-3 grid gap-3 rounded-xl border p-3 sm:grid-cols-[auto_1fr_1fr]">
              <div className="flex items-center gap-2 text-sm"><Switch checked={draft.lunchEnabled} onCheckedChange={checked => setDraft({ ...draft, lunchEnabled: checked })} aria-label="Weekday break" />Enabled</div>
              <label className="text-sm font-medium">Starts<Input className="mt-1.5" value={draft.lunchStart} onChange={event => setDraft({ ...draft, lunchStart: event.target.value })} /></label>
              <label className="text-sm font-medium">Ends<Input className="mt-1.5" value={draft.lunchEnd} onChange={event => setDraft({ ...draft, lunchEnd: event.target.value })} /></label>
            </div>
          )}
        </section>
        <div className="space-y-5">
          <section className="panel p-6">
            <h2 className="panel-title">Scheduling rules</h2>
            <label className="mt-4 block text-sm font-medium">Time between bookings<Select value={String(draft.bufferMinutes)} onValueChange={value => value && setDraft({ ...draft, bufferMinutes: Number(value) })} itemToStringLabel={value => value === '0' ? 'No buffer' : `${value} minutes`}><SelectTrigger className="mt-1.5 h-10 w-full"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="0">No buffer</SelectItem><SelectItem value="15">15 minutes</SelectItem></SelectContent></Select></label>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-medium">Minimum notice<Select value={String(draft.minimumNoticeMinutes)} onValueChange={value => value && setDraft({ ...draft, minimumNoticeMinutes: Number(value) })} itemToStringLabel={value => value === '0' ? 'None' : value === '60' ? '1 hour' : `${value} minutes`}><SelectTrigger className="mt-1.5 h-10 w-full"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="0">None</SelectItem><SelectItem value="30">30 minutes</SelectItem><SelectItem value="60">1 hour</SelectItem></SelectContent></Select></label>
              <label className="text-sm font-medium">Booking window<Select value={String(draft.bookingWindowDays)} onValueChange={value => value && setDraft({ ...draft, bookingWindowDays: Number(value) })} itemToStringLabel={value => `${value} days`}><SelectTrigger className="mt-1.5 h-10 w-full"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="30">30 days</SelectItem><SelectItem value="60">60 days</SelectItem></SelectContent></Select></label>
            </div>
            <div className="mt-4 flex items-center justify-between"><div><p className="text-sm font-medium">Avoid calendar conflicts</p><p className="text-sm text-muted-foreground">Block busy times in Google Calendar.</p></div><Switch checked={draft.avoidCalendarConflicts} onCheckedChange={checked => setDraft({ ...draft, avoidCalendarConflicts: checked })} /></div>
          </section>
          <section className="panel p-6">
            <div className="mb-4 flex items-center justify-between"><h2 className="panel-title">Date overrides</h2><Button variant="secondary" onClick={() => setOverrideOpen(true)}><Plus data-icon="inline-start" />Add date</Button></div>
            {draft.dateOverrides.map(item => (
              <div key={item.date} className="mb-3 flex items-center gap-3 rounded-xl border p-3">
                <span className="flex size-12 flex-col items-center justify-center rounded-lg bg-accent text-xs font-semibold text-primary">{item.date.slice(8)}<span>{new Date(`${item.date}T12:00:00`).toLocaleDateString('en-GB', { month: 'short' }).toUpperCase()}</span></span>
                <div><p className="font-medium">{new Date(`${item.date}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</p><p className="text-sm text-muted-foreground">{item.kind === 'closed' ? `Closed · ${item.note}` : `${item.start} – ${item.end} · ${item.note}`}</p></div>
              </div>
            ))}
            <p className="text-sm text-muted-foreground">Hours apply to the widget and AI agents.</p>
          </section>
        </div>
      </div>
      <OverrideDialog open={overrideOpen} onOpenChange={setOverrideOpen} onSave={override => setDraft({ ...draft, dateOverrides: [...draft.dateOverrides.filter(item => item.date !== override.date), override] })} />
    </>
  )
}

function OverrideDialog({ open, onOpenChange, onSave }: { open: boolean; onOpenChange: (open: boolean) => void; onSave: (override: DateOverride) => void }) {
  const [date, setDate] = React.useState('2027-02-01')
  const [kind, setKind] = React.useState<'closed' | 'custom'>('closed')
  const [note, setNote] = React.useState('Staff training')
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[440px] rounded-[18px] p-7">
        <DialogHeader><DialogTitle>Add date override</DialogTitle><DialogDescription>Override your weekly hours for one day.</DialogDescription></DialogHeader>
        <label className="text-sm font-medium">Date<Input className="mt-1.5" type="date" value={date} onChange={event => setDate(event.target.value)} /></label>
        <button onClick={() => setKind('closed')} className={`rounded-xl border p-4 text-left ${kind === 'closed' ? 'border-primary bg-accent' : ''}`}><p className="font-medium">Closed all day</p><p className="text-sm text-muted-foreground">Block all appointments for this date.</p></button>
        <button onClick={() => setKind('custom')} className={`rounded-xl border p-4 text-left ${kind === 'custom' ? 'border-primary bg-accent' : ''}`}><p className="font-medium">Custom hours</p><p className="text-sm text-muted-foreground">Set a different start and end time.</p></button>
        <label className="text-sm font-medium">Internal note (optional)<Input className="mt-1.5" value={note} onChange={event => setNote(event.target.value)} /></label>
        <p className="text-sm text-muted-foreground">No existing bookings are affected.</p>
        <DialogFooter className="border-0 bg-transparent p-0"><Button variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button><Button onClick={() => { onSave({ date, kind: kind === 'closed' ? 'closed' : 'custom', start: '09:00', end: '12:00', note }); onOpenChange(false) }}>Save override</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function WidgetPage() {
  const { widgetSettings, updateWidgetSettings, serviceList, workspace } = useDaymark()
  const [tab, setTab] = React.useState<'Appearance' | 'Installation'>('Appearance')
  const [draft, setDraft] = React.useState(widgetSettings)
  const [preview, setPreview] = React.useState<'Desktop' | 'Mobile'>('Desktop')
  React.useEffect(() => setDraft(widgetSettings), [widgetSettings])
  const snippet = `<div id="daymark-booking"></div>\n<script\n  src="https://daymark.example/widget.js"\n  data-business="${workspace.slug}"\n  data-target="#daymark-booking"\n  defer>\n</script>`
  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="page-title">Booking widget</h1><p className="mt-1 text-muted-foreground">Customise the booking experience on your website.</p></div>
        {tab === 'Appearance' ? <Button onClick={() => { updateWidgetSettings(draft); toast('Widget settings saved') }}><Check data-icon="inline-start" />Save changes</Button> : <Button variant="secondary" onClick={() => { navigator.clipboard?.writeText(`https://daymark.example/book/${workspace.slug}`); toast('Link copied') }}><Link2 data-icon="inline-start" />Copy link</Button>}
      </div>
      <div className="mb-5 flex gap-6 border-b">
        {(['Appearance', 'Installation'] as const).map(item => <button key={item} onClick={() => setTab(item)} className={`pb-3 text-sm ${tab === item ? 'border-b-2 border-primary font-semibold text-primary' : 'text-muted-foreground'}`}>{item}</button>)}
      </div>
      {tab === 'Appearance' ? (
        <div className="grid gap-5 xl:grid-cols-[.9fr_1.1fr]">
          <section className="panel p-6">
            <h2 className="panel-title">Branding</h2>
            <div className="mt-4 flex items-center justify-between rounded-xl border p-3"><div className="flex items-center gap-3"><BusinessMark kind={workspace.kind} /><div><p className="font-medium">{draft.businessName}</p><p className="text-xs text-muted-foreground">SVG · 4 KB</p></div></div><label className="inline-flex"><input type="file" accept="image/svg+xml,image/png" className="sr-only" onChange={() => toast('Demo logo kept. Uploaded files are not stored.')} /><Button variant="secondary" type="button" onClick={event => (event.currentTarget.previousElementSibling as HTMLInputElement | null)?.click()}>Replace</Button></label></div>
            <p className="mt-5 text-sm font-medium">Accent colour</p>
            <div className="mt-2 flex items-center gap-2">{colours.concat('#096550').map(colour => <button key={colour} aria-label={colour} onClick={() => setDraft({ ...draft, accent: colour })} className={`size-7 rounded-full ${draft.accent === colour ? 'ring-2 ring-offset-2 ring-primary' : ''}`} style={{ background: colour }} />)}<span className="ml-auto text-sm text-muted-foreground">{draft.accent}</span></div>
            <h3 className="mt-6 font-semibold">Widget content</h3>
            <label className="mt-3 block text-sm font-medium">Heading<Input className="mt-1.5" value={draft.heading} onChange={event => setDraft({ ...draft, heading: event.target.value })} /></label>
            <label className="mt-3 block text-sm font-medium">Button label<Input className="mt-1.5" value={draft.buttonText} onChange={event => setDraft({ ...draft, buttonText: event.target.value })} /></label>
            <div className="mt-4 flex items-center justify-between"><div><p className="text-sm font-medium">Show service details</p><p className="text-sm text-muted-foreground">Include duration and meeting type.</p></div><Switch checked={draft.showServiceDetails} onCheckedChange={checked => setDraft({ ...draft, showServiceDetails: checked })} /></div>
            <div className="mt-4 flex items-center justify-between"><div><p className="text-sm font-medium">Show Daymark branding</p><p className="text-sm text-muted-foreground">Display a small credit below the form.</p></div><Switch checked={draft.showDaymarkBranding} onCheckedChange={checked => setDraft({ ...draft, showDaymarkBranding: checked })} /></div>
          </section>
          <section className="panel p-6">
            <div className="mb-4 flex items-center justify-between"><h2 className="panel-title">Live preview</h2><div className="flex rounded-[10px] bg-[#E9EEEB] p-1"><button className={`flex h-8 items-center gap-1 rounded-[7px] px-3 text-sm ${preview === 'Desktop' ? 'bg-white shadow-sm' : ''}`} onClick={() => setPreview('Desktop')}><Monitor className="size-4" />Desktop</button><button className={`flex h-8 items-center gap-1 rounded-[7px] px-3 text-sm ${preview === 'Mobile' ? 'bg-white shadow-sm' : ''}`} onClick={() => setPreview('Mobile')}><Smartphone className="size-4" />Mobile</button></div></div>
            <div className="flex justify-center rounded-xl bg-[#F3F6F4] p-6">
              <div className={`rounded-2xl border bg-white p-5 shadow-sm ${preview === 'Mobile' ? 'w-[280px]' : 'w-full max-w-[420px]'}`}>
                <div className="flex items-center gap-2"><BusinessMark kind={workspace.kind} className="size-8" /><span className="font-semibold">{draft.businessName}</span></div>
                <h3 className="mt-5 text-xl font-semibold">{draft.heading}</h3>
                <p className="mt-1 text-sm text-muted-foreground">Choose a service to get started.</p>
                <div className="mt-4 space-y-2">{serviceList.filter(service => service.channels.website).map(service => <div key={service.id} className="flex items-center justify-between rounded-xl border p-3"><div><p className="font-medium">{service.name}</p>{draft.showServiceDetails && <p className="text-xs text-muted-foreground">{service.duration} min · {service.meetingType}</p>}</div><span>›</span></div>)}</div>
                <button className="mt-4 h-11 w-full rounded-[9px] text-white" style={{ background: draft.accent }}>{draft.buttonText} →</button>
                {draft.showDaymarkBranding && <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">Powered by <DaymarkMark className="size-4" /> Daymark</p>}
              </div>
            </div>
          </section>
        </div>
      ) : (
        <div className="grid gap-5 xl:grid-cols-[1.2fr_.8fr]">
          <div className="space-y-5">
            <section className="panel p-6">
              <div className="mb-4 flex items-center justify-between"><h2 className="panel-title">Embed on your website</h2><span className="text-xs text-muted-foreground">{'</>'} Example</span></div>
              <div className="mb-4 flex rounded-[10px] bg-[#E9EEEB] p-1 w-fit"><span className="rounded-[7px] bg-white px-3 py-1.5 text-sm shadow-sm">Inline widget</span><span className="px-3 py-1.5 text-sm text-muted-foreground">Popup button</span></div>
              <p className="mb-3 text-sm text-muted-foreground">Place the code where you want the booking form to appear.</p>
              <pre className="overflow-x-auto rounded-xl bg-[#12241F] p-4 text-[13px] leading-6 text-[#D7E7E0]">{snippet}</pre>
              <div className="mt-4 flex items-center justify-between"><p className="text-sm text-muted-foreground">Demo snippet · inactive URL</p><Button onClick={() => { navigator.clipboard?.writeText(snippet); toast('Sample installation code copied') }}><Copy data-icon="inline-start" />Copy code</Button></div>
            </section>
            <section className="panel p-6">
              <h2 className="panel-title">Share a booking link</h2>
              <div className="mt-4 flex gap-2"><Input readOnly value={`daymark.example/book/${workspace.slug}`} /><Button variant="secondary" onClick={() => { navigator.clipboard?.writeText(`https://daymark.example/book/${workspace.slug}`); toast('Booking link copied') }}>Copy</Button></div>
            </section>
          </div>
          <div className="space-y-5">
            <section className="panel p-6">
              <h2 className="panel-title">Installation checklist</h2>
              <ol className="mt-4 space-y-4 text-sm"><li><strong>1 Copy the snippet</strong><p className="text-muted-foreground">Choose how the widget opens on your site.</p></li><li><strong>2 Add it to your page</strong><p className="text-muted-foreground">Use an HTML block in your website editor.</p></li><li><strong>3 Check the booking flow</strong><p className="text-muted-foreground">Preview the page and run a test booking.</p></li></ol>
              <Link href={`/book/${workspace.slug}`}><Button variant="secondary" className="mt-5 w-full">Preview booking flow</Button></Link>
            </section>
            <section className="panel p-6">
              <div className="flex items-center justify-between"><h2 className="panel-title">Website connection</h2><span className="text-xs text-muted-foreground">Demo</span></div>
              <p className="mt-3 text-sm">{workspace.profile.email.split('@')[1] ?? `${workspace.slug}.example`}</p>
              <Button variant="secondary" className="mt-4 w-full" onClick={() => toast('Demo installation checked')}>Test installation</Button>
            </section>
          </div>
        </div>
      )}
    </>
  )
}

function IntegrationsPage() {
  const { workspace, refreshIntegrations, testIntegration, setIntegrationConnected, setSimulateCrmFailure, simulateCrmFailure } = useDaymark()
  const [open, setOpen] = React.useState<'calendar' | 'crm' | null>(null)
  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="page-title">Integrations</h1><p className="mt-1 text-muted-foreground">Connect your calendar and keep customer records up to date.</p></div>
        <Button variant="secondary" onClick={async () => { await refreshIntegrations(); toast('Integration status refreshed') }}>Refresh status</Button>
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        {[{ key: 'calendar' as const, name: 'Google Calendar', copy: 'Check availability and add appointments to the shared calendar.', meta: `${workspace.name} · ${workspace.services[0]?.name ?? 'Bookings'}`, state: workspace.calendar }, { key: 'crm' as const, name: 'GoHighLevel', copy: 'Keep contacts and appointment details up to date in your CRM.', meta: `${workspace.name} · ${workspace.city}`, state: workspace.crm }].map(item => (
          <section key={item.key} className="panel p-6">
            <div className="flex items-start justify-between"><h2 className="text-lg font-semibold">{item.name}</h2><StatusBadge status={item.state.connected ? 'Active' : 'Inactive'} /></div>
            <p className="mt-2 text-sm text-muted-foreground">{item.copy}</p>
            <div className="mt-4 space-y-2 text-sm"><p className="flex justify-between"><span className="text-muted-foreground">{item.key === 'calendar' ? 'Calendar' : 'Location'}</span>{item.meta}</p><p className="flex justify-between"><span className="text-muted-foreground">Last sync</span>{item.state.lastSync}</p></div>
            <div className="mt-5 flex gap-2"><Button variant="ghost" onClick={async () => toast(await testIntegration(item.key))}>Test connection</Button><Button variant="secondary" onClick={() => setOpen(item.key)}>Manage</Button></div>
          </section>
        ))}
      </div>
      <section className="panel mt-5 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-5"><h2 className="panel-title">Sync history</h2></div>
        {workspace.syncHistory.map(item => <div key={item.id} className="grid grid-cols-[1.4fr_1fr_.8fr_.7fr] items-center border-t px-6 py-4 text-sm"><span>{item.event}</span><span>{item.integration}</span><span className="text-muted-foreground">{item.time}</span><StatusBadge status={item.status} /></div>)}
        <p className="border-t px-6 py-4 text-sm text-muted-foreground">Demo connections use sample accounts. No events or contacts are sent.</p>
      </section>
      <Sheet open={!!open} onOpenChange={value => !value && setOpen(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-[420px]">
          <SheetHeader><SheetTitle>{open === 'calendar' ? 'Google Calendar' : 'GoHighLevel'}</SheetTitle><SheetDescription>Connection settings</SheetDescription></SheetHeader>
          <div className="mt-6 space-y-4 px-1">
            <p className="text-sm text-muted-foreground">These settings stay in this demo and never contact a live account.</p>
            {open === 'crm' && <div className="flex items-center justify-between rounded-xl border p-4"><div><p className="text-sm font-medium">Simulate next CRM failure</p><p className="text-sm text-muted-foreground">The appointment is kept and only this step can be retried.</p></div><Switch checked={simulateCrmFailure} onCheckedChange={setSimulateCrmFailure} /></div>}
            <Button variant="ghost" className="text-destructive" onClick={() => { if (open) setIntegrationConnected(open, false); setOpen(null) }}>Disconnect</Button>
            <Button onClick={() => { if (open) setIntegrationConnected(open, true); setOpen(null); toast('Configuration saved') }}>Save changes</Button>
          </div>
        </SheetContent>
      </Sheet>
    </>
  )
}

function SettingsPage({ onNavigate }: { onNavigate: (page: string) => void }) {
  const { workspace, workspaces, switchWorkspace, owner, updateOwner, updateProfile, addWorkspace } = useDaymark()
  const [profile, setProfile] = React.useState(workspace.profile)
  const [setupOpen, setSetupOpen] = React.useState(false)
  const [step, setStep] = React.useState(1)
  const [name, setName] = React.useState('Oakwood Nursery')
  const [location, setLocation] = React.useState('Chorlton, Manchester')
  const [serviceName, setServiceName] = React.useState(workspace.services[0]?.name ?? 'Appointment')
  React.useEffect(() => setProfile(workspace.profile), [workspace])
  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="page-title">Settings</h1><p className="mt-1 text-muted-foreground">Manage business details, regional preferences and workspaces.</p></div>
        <Button onClick={() => { updateProfile(profile); toast('Settings saved') }}><Check data-icon="inline-start" />Save changes</Button>
      </div>
      <div className="grid gap-5 xl:grid-cols-[1.2fr_.8fr]">
        <div className="space-y-5">
          <section className="panel p-6">
            <h2 className="panel-title">Business profile</h2>
            <p className="mt-1 text-sm text-muted-foreground">Customers see this information when they book.</p>
            <div className="mt-4 flex items-center justify-between"><div className="flex items-center gap-3"><BusinessMark kind={workspace.kind} /><div><p className="font-medium">Business logo</p><p className="text-sm text-muted-foreground">Displayed on your booking page.</p></div></div><label className="inline-flex"><input type="file" accept="image/svg+xml,image/png" className="sr-only" onChange={() => toast('Demo logo kept. Uploaded files are not stored.')} /><Button variant="secondary" type="button" onClick={event => (event.currentTarget.previousElementSibling as HTMLInputElement | null)?.click()}>Change logo</Button></label></div>
            <label className="mt-4 block text-sm font-medium">Business name<Input className="mt-1.5" value={profile.name} onChange={event => setProfile({ ...profile, name: event.target.value })} /></label>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-medium">Contact email<Input className="mt-1.5" value={profile.email} onChange={event => setProfile({ ...profile, email: event.target.value })} /></label>
              <label className="text-sm font-medium">Phone number<Input className="mt-1.5" value={profile.phone} onChange={event => setProfile({ ...profile, phone: event.target.value })} /></label>
            </div>
            <label className="mt-4 block text-sm font-medium">Public location<Input className="mt-1.5" value={profile.location} onChange={event => setProfile({ ...profile, location: event.target.value })} /></label>
          </section>
          <section className="panel p-6">
            <h2 className="panel-title">Regional preferences</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-medium">Time zone<Input className="mt-1.5" value={profile.timezone} readOnly /></label>
              <label className="text-sm font-medium">Time format<Input className="mt-1.5" value={profile.timeFormat} readOnly /></label>
            </div>
          </section>
        </div>
        <div className="space-y-5">
          <section className="panel p-6">
            <h2 className="panel-title">Your workspaces</h2>
            <div className="mt-4 space-y-2">
              {workspaces.map(item => <button key={item.id} onClick={() => switchWorkspace(item.id)} className="flex w-full items-center gap-3 rounded-xl border p-3 text-left"><BusinessMark kind={item.kind} /><span className="flex-1"><span className="block font-medium">{item.name}</span><span className="text-sm text-muted-foreground">{item.city}</span></span>{item.id === workspace.id ? <StatusBadge status="Active" /> : <span>›</span>}</button>)}
            </div>
            <Button variant="secondary" className="mt-4 w-full" onClick={() => { setStep(1); setSetupOpen(true) }}><Plus data-icon="inline-start" />Add business</Button>
          </section>
          <section className="panel p-6">
            <h2 className="panel-title">Your profile</h2>
            <div className="mt-4 flex items-center gap-3"><span className="flex size-10 items-center justify-center rounded-full bg-[#EEEBFC] text-sm font-bold text-[#6853B2]">NW</span><div><p className="font-medium">{owner.name}</p><p className="text-sm text-muted-foreground">{owner.role}</p></div></div>
            <label className="mt-4 block text-sm font-medium">Email<Input className="mt-1.5" value={owner.email} onChange={event => updateOwner({ ...owner, email: event.target.value })} /></label>
            <p className="mt-4 flex justify-between text-sm"><span className="text-muted-foreground">Display language</span>English (UK)</p>
            <p className="mt-4 rounded-xl bg-[#F0F7F4] p-3 text-sm text-[#355D50]">Each workspace keeps its own bookings, leads and availability.</p>
            <div className="mt-4 flex gap-2"><Link href="/sign-in"><Button variant="secondary">Sign in</Button></Link><Link href="/create-account"><Button variant="ghost">Create account</Button></Link></div>
          </section>
        </div>
      </div>
      <Dialog open={setupOpen} onOpenChange={setSetupOpen}>
        <DialogContent className="max-w-[460px] rounded-[18px] p-7">
          <div className="mb-4 flex items-center gap-2"><DaymarkMark /><span className="font-semibold">Daymark</span></div>
          <div className="mb-4 h-1 rounded bg-muted"><div className="h-1 rounded bg-primary" style={{ width: step === 1 ? '50%' : '100%' }} /></div>
          <p className="text-sm text-muted-foreground">Step {step} of 2</p>
          {step === 1 ? (
            <>
              <DialogHeader><DialogTitle>Add a business</DialogTitle><DialogDescription>Create a separate workspace for this business.</DialogDescription></DialogHeader>
              <label className="text-sm font-medium">Business name<Input className="mt-1.5" value={name} onChange={event => setName(event.target.value)} /></label>
              <label className="text-sm font-medium">Public location<Input className="mt-1.5" value={location} onChange={event => setLocation(event.target.value)} /></label>
              <label className="text-sm font-medium">Time zone<Input className="mt-1.5" value="Europe/London" readOnly /></label>
              <label className="text-sm font-medium">Booking link<Input className="mt-1.5" readOnly value={`daymark.example/book/${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`} /></label>
              <DialogFooter className="border-0 bg-transparent p-0"><Button variant="ghost" onClick={() => setSetupOpen(false)}>Cancel</Button><Button disabled={!name.trim()} onClick={() => setStep(2)}>Continue</Button></DialogFooter>
            </>
          ) : (
            <>
              <DialogHeader><DialogTitle>Set up your first service</DialogTitle><DialogDescription>Choose how customers can book with {name}.</DialogDescription></DialogHeader>
              <label className="text-sm font-medium">Service name<Input className="mt-1.5" value={serviceName} onChange={event => setServiceName(event.target.value)} /></label>
              <DialogFooter className="border-0 bg-transparent p-0"><Button variant="ghost" onClick={() => setStep(1)}>Back</Button><Button onClick={() => { addWorkspace({ name, location, serviceName, duration: 30, meetingType: 'In person', daysOpen: [true, true, true, true, true, false, false], openingTime: '09:00', closingTime: '17:00' }); setSetupOpen(false); onNavigate('Overview'); toast('Workspace created') }}>Create workspace</Button></DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
