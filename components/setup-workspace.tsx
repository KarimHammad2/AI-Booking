'use client'

import * as React from 'react'
import Link from 'next/link'
import { ArrowUpRight, CalendarDays, Check, Clock3, Coffee, Copy, DoorOpen, Globe, Link2, MapPin, Pencil, Phone, Plus, RefreshCw, Trash2, UserRound, Waypoints } from 'lucide-react'
import { toast } from 'sonner'
import { BusinessMark, DaymarkMark } from '@/components/brand'
import { IntegrationMark } from '@/components/integration-marks'
import { StatusBadge } from '@/components/status'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { formatClock, initials } from '@/lib/format'
import { DISPLAY_LANGUAGES, TIME_FORMATS, listTimeZones } from '@/lib/regional'
import { useDaymark } from '@/lib/daymark-store'
import type { DateOverride, DaymarkService } from '@/lib/daymark-types'
import { InvitePanel } from '@/components/invite-panel'
import { WidgetPage } from '@/components/widget-builder/widget-page'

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

const SERVICE_CHANNELS = [
  { key: 'website', label: 'Website', icon: Globe },
  { key: 'ai', label: 'AI bookings', icon: Waypoints },
  { key: 'staff', label: 'Staff', icon: UserRound },
] as const

function ServicesPage({ onNavigate }: { onNavigate: (page: string) => void }) {
  const { serviceList, saveServices, workspace, live } = useDaymark()
  const [editing, setEditing] = React.useState<DaymarkService | null>(null)
  const [copiedId, setCopiedId] = React.useState<string | null>(null)
  const copyTimer = React.useRef<number | null>(null)

  React.useEffect(() => () => { if (copyTimer.current) window.clearTimeout(copyTimer.current) }, [])

  const startNew = () => setEditing({ id: `svc-${Date.now()}`, name: '', duration: 30, location: workspace.profile.location, description: '', meetingType: 'In person', colour: '#279271', active: true, channels: { website: true, ai: true, staff: true } })

  const toggleChannel = (service: DaymarkService, channel: typeof SERVICE_CHANNELS[number]['key'], checked: boolean) => {
    void saveServices(serviceList.map(item => item.id === service.id ? { ...item, channels: { ...item.channels, [channel]: checked } } : item)).catch(error => toast(error instanceof Error ? error.message : 'Could not update this channel.'))
  }

  const copyLink = (service: DaymarkService) => {
    const origin = live ? window.location.origin : 'https://daymark.example'
    void navigator.clipboard?.writeText(`${origin}/book/${workspace.slug}?service=${encodeURIComponent(service.name)}`).then(() => {
      setCopiedId(service.id)
      toast('Service link copied')
      if (copyTimer.current) window.clearTimeout(copyTimer.current)
      copyTimer.current = window.setTimeout(() => setCopiedId(current => current === service.id ? null : current), 1600)
    }).catch(() => toast('Could not copy the service link.'))
  }

  const countLabel = serviceList.length === 1 ? '1 service' : `${serviceList.length} services`

  return (
    <>
      <div className="mb-5 flex items-start justify-between gap-3 sm:mb-6 sm:items-end">
        <div className="min-w-0">
          <h1 className="page-title">Services</h1>
          <p className="mt-1 text-muted-foreground">{countLabel}. Choose which appointments customers and AI assistants can book.</p>
        </div>
        <Button className="shrink-0" onClick={startNew}><Plus data-icon="inline-start" /><span className="hidden sm:inline">New service</span><span className="sm:hidden">New</span></Button>
      </div>
      {serviceList.length === 0 ? (
        <section className="panel flex flex-col items-center px-6 py-16 text-center">
          <span className="flex size-14 items-center justify-center rounded-[18px] bg-accent text-primary"><CalendarDays className="size-7" strokeWidth={1.7} /></span>
          <h2 className="mt-4 text-lg font-semibold">No services yet</h2>
          <p className="mt-1 max-w-sm text-sm leading-relaxed text-muted-foreground">Add the appointments customers and AI assistants can book from your website.</p>
          <Button className="mt-5" onClick={startNew}><Plus data-icon="inline-start" />New service</Button>
        </section>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))] gap-5">
          {serviceList.map(service => {
            const Icon = service.meetingType === 'By phone' ? Phone : service.name.includes('Settling') ? DoorOpen : CalendarDays
            const copied = copiedId === service.id
            return (
              <article key={service.id} className={`panel flex flex-col p-6 ${service.active ? '' : 'opacity-75'}`}>
                <div className="flex items-start justify-between gap-3">
                  <span className="flex size-14 items-center justify-center rounded-[18px]" style={{ background: `color-mix(in srgb, ${service.colour} 16%, white)`, color: service.colour }}><Icon className="size-7" strokeWidth={1.7} /></span>
                  <StatusBadge status={service.active ? 'Active' : 'Inactive'} />
                </div>
                <h2 className="mt-5 text-[20px] font-semibold tracking-[-0.65px]">{service.name}</h2>
                <p className="mt-1.5 min-h-11 text-sm leading-relaxed text-muted-foreground">{service.description || 'Add a short description so customers know what to expect.'}</p>
                <div className="mt-4 space-y-2.5 text-sm text-muted-foreground">
                  <p className="flex items-center gap-2"><Clock3 className="size-4 shrink-0" strokeWidth={1.8} />{service.duration} minutes</p>
                  <p className="flex items-center gap-2"><span className="shrink-0">{service.meetingType === 'By phone' ? <Phone className="size-4" strokeWidth={1.8} /> : <MapPin className="size-4" strokeWidth={1.8} />}</span><span className="min-w-0 truncate">{service.meetingType === 'By phone' ? 'Phone call' : service.location || 'In person'}</span></p>
                </div>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {SERVICE_CHANNELS.map(channel => {
                    const on = service.channels[channel.key]
                    const ChannelIcon = channel.icon
                    return <span key={channel.key} className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${on ? 'bg-accent text-primary' : 'bg-[#F3F6F5] text-[#8A9994]'}`}><ChannelIcon className="size-3.5" strokeWidth={1.8} />{channel.label}</span>
                  })}
                </div>
                <div className="mt-5 grid grid-cols-2 gap-2.5 border-t border-[#EBEFED] pt-4">
                  <Button variant="secondary" onClick={() => setEditing(service)}><Pencil data-icon="inline-start" />Edit</Button>
                  <Button variant="secondary" onClick={() => copyLink(service)}>{copied ? <Check data-icon="inline-start" /> : <Link2 data-icon="inline-start" />}{copied ? 'Copied' : 'Copy link'}</Button>
                </div>
              </article>
            )
          })}
          <button type="button" onClick={startNew} className="flex min-h-[280px] flex-col items-center justify-center gap-3 rounded-[15px] border border-dashed border-[#D5DED9] bg-transparent px-6 py-10 text-center transition-colors hover:border-primary/40 hover:bg-white">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-accent text-primary"><Plus className="size-5" strokeWidth={1.8} /></span>
            <span className="text-[15px] font-semibold">Add a service</span>
            <span className="max-w-[220px] text-sm leading-relaxed text-muted-foreground">Create another appointment customers can book.</span>
          </button>
        </div>
      )}
      {serviceList.length > 0 && (
        <section className="panel mt-5 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-5">
            <div>
              <h2 className="panel-title">Booking channels</h2>
              <p className="mt-1 text-sm text-muted-foreground">Turn a service on or off for the website, AI assistants, and your team.</p>
            </div>
            <button type="button" className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-primary hover:underline" onClick={() => onNavigate('Booking widget')}>Edit widget <ArrowUpRight className="size-4" strokeWidth={1.8} /></button>
          </div>
          <div className="hidden md:block">
            <div className="grid grid-cols-[1.5fr_1fr_1fr_1fr] border-t border-[#EBEFED] bg-[#F8FAF9] px-6 py-3 text-[12.5px] text-muted-foreground">
              <span>Service</span>
              {SERVICE_CHANNELS.map(channel => {
                const ChannelIcon = channel.icon
                return <span key={channel.key} className="flex items-center justify-center gap-2 font-medium"><ChannelIcon className="size-4" strokeWidth={1.8} />{channel.key === 'website' ? 'Website widget' : channel.label}</span>
              })}
            </div>
            {serviceList.map(service => (
              <div key={service.id} className="grid min-h-[59px] grid-cols-[1.5fr_1fr_1fr_1fr] items-center border-t border-[#EBEFED] px-6">
                <span className="flex min-w-0 items-center gap-2.5">
                  <i className="size-2 shrink-0 rounded-full" style={{ background: service.colour }} />
                  <span className="truncate font-medium">{service.name}</span>
                  {!service.active && <span className="shrink-0 text-xs text-muted-foreground">Inactive</span>}
                </span>
                {SERVICE_CHANNELS.map(channel => (
                  <span key={channel.key} className="flex justify-center">
                    <Switch checked={service.channels[channel.key]} onCheckedChange={checked => toggleChannel(service, channel.key, checked)} aria-label={`${service.name} on ${channel.label}`} />
                  </span>
                ))}
              </div>
            ))}
          </div>
          <div className="divide-y border-t border-[#EBEFED] md:hidden">
            {serviceList.map(service => (
              <div key={service.id} className="space-y-3 px-5 py-4">
                <p className="flex items-center gap-2 font-medium"><i className="size-2 rounded-full" style={{ background: service.colour }} />{service.name}</p>
                {SERVICE_CHANNELS.map(channel => {
                  const ChannelIcon = channel.icon
                  return (
                    <div key={channel.key} className="flex items-center justify-between gap-3">
                      <span className="flex items-center gap-2 text-sm text-muted-foreground"><ChannelIcon className="size-4" strokeWidth={1.8} />{channel.label}</span>
                      <Switch checked={service.channels[channel.key]} onCheckedChange={checked => toggleChannel(service, channel.key, checked)} aria-label={`${service.name} on ${channel.label}`} />
                    </div>
                  )
                })}
              </div>
            ))}
          </div>
        </section>
      )}
      <ServiceEditor service={editing} onClose={() => setEditing(null)} />
    </>
  )
}

function ServiceEditor({ service, onClose }: { service: DaymarkService | null; onClose: () => void }) {
  const { serviceList, saveServices, archiveService } = useDaymark()
  const [draft, setDraft] = React.useState<DaymarkService | null>(service)
  const [error, setError] = React.useState('')
  React.useEffect(() => { setDraft(service); setError('') }, [service])
  if (!draft) return null
  const DraftIcon = draft.meetingType === 'By phone' ? Phone : draft.name.includes('Settling') ? DoorOpen : CalendarDays
  return (
    <Sheet open={!!service} onOpenChange={open => !open && onClose()}>
      <SheetContent className="flex w-full flex-col gap-0 overflow-y-auto p-0 sm:max-w-[420px]">
        <SheetHeader className="border-b px-5 sm:px-7 py-6"><SheetTitle className="text-[21px]">{serviceList.some(item => item.id === draft.id) ? 'Edit service' : 'New service'}</SheetTitle><SheetDescription>Changes apply to future bookings.</SheetDescription></SheetHeader>
        <div className="flex flex-1 flex-col gap-4 px-5 sm:px-7 py-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl" style={{ background: `color-mix(in srgb, ${draft.colour} 16%, white)`, color: draft.colour }}><DraftIcon className="size-6" strokeWidth={1.7} /></span>
              <div>
                <p className="text-sm font-medium">Service colour</p>
                <div className="mt-2 flex gap-2">{colours.map(colour => <button key={colour} aria-label={`Use colour ${colour}`} onClick={() => setDraft({ ...draft, colour })} className={`size-7 rounded-full ${draft.colour === colour ? 'ring-2 ring-offset-2 ring-primary' : ''}`} style={{ background: colour }} />)}</div>
              </div>
            </div>
            <StatusBadge status={draft.active ? 'Active' : 'Inactive'} />
          </div>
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
            <div className="flex items-center justify-between"><div><p className="text-sm font-medium">AI bookings</p><p className="text-sm text-muted-foreground">Allow bookings through supported assistants.</p></div><Switch checked={draft.channels.ai} onCheckedChange={checked => setDraft({ ...draft, channels: { ...draft.channels, ai: checked } })} /></div>
            <div className="flex items-center justify-between"><div><p className="text-sm font-medium">Staff</p><p className="text-sm text-muted-foreground">Allow the team to book this service.</p></div><Switch checked={draft.channels.staff} onCheckedChange={checked => setDraft({ ...draft, channels: { ...draft.channels, staff: checked } })} /></div>
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </div>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t px-5 py-5 sm:px-7">
          {serviceList.some(item => item.id === draft.id) ? <Button variant="ghost" onClick={() => { void archiveService(draft.id).then(() => { onClose(); toast('Service archived') }).catch(error => setError(error instanceof Error ? error.message : 'Could not archive this service.')) }}>Archive</Button> : <span />}
          <div className="flex gap-2"><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={() => { if (!draft.name.trim()) { setError('Enter a service name.'); return } const exists = serviceList.some(item => item.id === draft.id); void saveServices(exists ? serviceList.map(item => item.id === draft.id ? draft : item) : [...serviceList, draft]).then(() => { onClose(); toast('Service saved') }).catch(error => setError(error instanceof Error ? error.message : 'Could not save this service.')) }}><Check data-icon="inline-start" />{serviceList.some(item => item.id === draft.id) ? 'Save changes' : 'Create service'}</Button></div>
        </div>
      </SheetContent>
    </Sheet>
  )
}

function dayHoursFor(draft: { dayHours?: Array<{ start: string; end: string }>; openingTime: string; closingTime: string }, index: number) {
  return {
    start: draft.dayHours?.[index]?.start ?? draft.openingTime,
    end: draft.dayHours?.[index]?.end ?? draft.closingTime,
  }
}

function timezoneChip(zone: string) {
  const city = zone.split('/').pop()?.replaceAll('_', ' ') ?? zone
  try {
    const name = new Intl.DateTimeFormat('en-GB', { timeZone: zone, timeZoneName: 'short' }).formatToParts(new Date()).find(part => part.type === 'timeZoneName')?.value
    return name ? `${city} (${name})` : city
  } catch {
    return city
  }
}

const TIME_OPTIONS = Array.from({ length: 96 }, (_, index) => `${String(Math.floor(index / 4)).padStart(2, '0')}:${String((index % 4) * 15).padStart(2, '0')}`)

function TimeSelect({ value, onChange, label, timeFormat, className }: { value: string; onChange: (value: string) => void; label: string; timeFormat: '24 hours' | '12 hours'; className?: string }) {
  const options = TIME_OPTIONS.includes(value) ? TIME_OPTIONS : [...TIME_OPTIONS, value].sort()
  return (
    <Select value={value} onValueChange={next => next && onChange(next)} itemToStringLabel={next => formatClock(next, timeFormat)}>
      <SelectTrigger className={`h-10 ${className ?? 'w-[7.25rem]'}`} aria-label={label}><SelectValue /></SelectTrigger>
      <SelectContent className="max-h-72">
        {options.map(option => <SelectItem key={option} value={option}>{formatClock(option, timeFormat)}</SelectItem>)}
      </SelectContent>
    </Select>
  )
}

function AvailabilityPage() {
  const { availability, updateAvailability, serviceList, workspace, today } = useDaymark()
  const timeFormat = workspace.profile.timeFormat
  const [draft, setDraft] = React.useState(availability)
  const [overrideOpen, setOverrideOpen] = React.useState(false)
  const [breakOpen, setBreakOpen] = React.useState(false)
  React.useEffect(() => setDraft(availability), [availability])
  const dirty = JSON.stringify(draft) !== JSON.stringify(availability)
  const openDays = draft.daysOpen.filter(Boolean).length
  const timezoneLabel = timezoneChip(workspace.profile.timezone)
  const setDayTime = (index: number, field: 'start' | 'end', value: string) => {
    setDraft({
      ...draft,
      dayHours: Array.from({ length: 7 }, (_, day) => ({
        start: day === index && field === 'start' ? value : dayHoursFor(draft, day).start,
        end: day === index && field === 'end' ? value : dayHoursFor(draft, day).end,
      })),
    })
  }
  const copyHoursToOpenDays = (index: number) => {
    const source = dayHoursFor(draft, index)
    setDraft({
      ...draft,
      dayHours: Array.from({ length: 7 }, (_, day) => draft.daysOpen[day] ? source : dayHoursFor(draft, day)),
    })
    toast('Hours copied to every open day')
  }
  const overrides = [...draft.dateOverrides].sort((a, b) => a.date.localeCompare(b.date))
  return (
    <>
      <div className="mb-5 flex items-start justify-between gap-3 sm:mb-6 sm:items-end">
        <div className="min-w-0">
          <h1 className="page-title">Availability</h1>
          <p className="mt-1 text-muted-foreground">{openDays} open {openDays === 1 ? 'day' : 'days'} this week. Set usual hours and exceptions for specific dates.</p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-2 sm:flex-row sm:items-center sm:gap-3">
          {dirty && <span className="text-sm text-muted-foreground">Unsaved changes</span>}
          <Button onClick={() => { void updateAvailability(draft).then(() => toast('Availability saved')).catch(error => toast(error instanceof Error ? error.message : 'Could not save availability.')) }}><Check data-icon="inline-start" /><span className="hidden sm:inline">Save changes</span><span className="sm:hidden">Save</span></Button>
        </div>
      </div>
      <div className="grid gap-5 xl:grid-cols-[1.2fr_.8fr]">
        <section className="panel overflow-hidden">
          <div className="flex flex-wrap items-start justify-between gap-3 px-4 py-5 sm:px-6">
            <div>
              <h2 className="panel-title">Weekly hours</h2>
              <p className="mt-1 text-sm text-muted-foreground">{serviceList.length === 1 ? 'This service uses these hours.' : `All ${serviceList.length} services use these hours.`}</p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F3F6F5] px-2.5 py-1 text-xs font-medium text-muted-foreground"><Globe className="size-3.5" strokeWidth={1.8} />{timezoneLabel}</span>
          </div>
          <div className="divide-y divide-[#EBEFED] border-t border-[#EBEFED]">
            {days.map((day, index) => {
              const open = draft.daysOpen[index]
              const hours = dayHoursFor(draft, index)
              return (
                <div key={day} className={`grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2 px-4 py-3.5 sm:grid-cols-[auto_7.5rem_minmax(0,1fr)_auto] sm:px-6 ${open ? '' : 'bg-[#FBFCFB]'}`}>
                  <Switch checked={open} onCheckedChange={checked => setDraft({ ...draft, daysOpen: draft.daysOpen.map((value, i) => i === index ? checked : value) })} aria-label={`${day} availability`} />
                  <span className={`text-sm font-medium ${open ? '' : 'text-muted-foreground'}`}>{day}</span>
                  {open ? (
                    <div className="col-span-2 flex items-center gap-2 sm:col-span-1">
                      <TimeSelect value={hours.start} onChange={value => setDayTime(index, 'start', value)} label={`${day} opening time`} timeFormat={timeFormat} />
                      <span className="text-muted-foreground">–</span>
                      <TimeSelect value={hours.end} onChange={value => setDayTime(index, 'end', value)} label={`${day} closing time`} timeFormat={timeFormat} />
                    </div>
                  ) : (
                    <span className="col-span-2 text-sm text-muted-foreground sm:col-span-1">Closed</span>
                  )}
                  {open ? <Button variant="ghost" size="icon" className="col-span-2 justify-self-start sm:col-span-1 sm:justify-self-end" aria-label={`Copy ${day} hours to open days`} onClick={() => copyHoursToOpenDays(index)}><Copy className="size-4" /></Button> : <span className="hidden sm:block" />}
                </div>
              )
            })}
          </div>
          <div className="border-t border-[#EBEFED] px-4 py-4 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="flex items-center gap-2 text-sm"><Coffee className="size-4 text-muted-foreground" strokeWidth={1.8} />{draft.lunchEnabled ? `Weekday break · ${formatClock(draft.lunchStart, timeFormat)} – ${formatClock(draft.lunchEnd, timeFormat)}` : 'No weekday break'}</p>
              <Button variant="ghost" onClick={() => setBreakOpen(value => !value)}><Pencil className="size-4" />{breakOpen ? 'Done' : 'Edit break'}</Button>
            </div>
            {breakOpen && (
              <div className="mt-3 grid gap-3 rounded-xl border border-[#EBEFED] bg-[#F8FAF9] p-3 sm:grid-cols-[auto_1fr_1fr]">
                <div className="flex items-center gap-2 text-sm"><Switch checked={draft.lunchEnabled} onCheckedChange={checked => setDraft({ ...draft, lunchEnabled: checked })} aria-label="Weekday break" />Enabled</div>
                <label className="text-sm font-medium">Starts<div className="mt-1.5"><TimeSelect className="w-full" value={draft.lunchStart} onChange={value => setDraft({ ...draft, lunchStart: value })} label="Break start" timeFormat={timeFormat} /></div></label>
                <label className="text-sm font-medium">Ends<div className="mt-1.5"><TimeSelect className="w-full" value={draft.lunchEnd} onChange={value => setDraft({ ...draft, lunchEnd: value })} label="Break end" timeFormat={timeFormat} /></div></label>
              </div>
            )}
          </div>
        </section>
        <div className="space-y-5">
          <section className="panel p-4 sm:p-6">
            <h2 className="panel-title">Scheduling rules</h2>
            <p className="mt-1 text-sm text-muted-foreground">Control how soon and how far ahead people can book.</p>
            <label className="mt-5 block text-sm font-medium">Time between bookings<Select value={String(draft.bufferMinutes)} onValueChange={value => value && setDraft({ ...draft, bufferMinutes: Number(value) })} itemToStringLabel={value => value === '0' ? 'No buffer' : `${value} minutes`}><SelectTrigger className="mt-1.5 h-10 w-full"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="0">No buffer</SelectItem><SelectItem value="15">15 minutes</SelectItem></SelectContent></Select><span className="mt-1.5 block text-sm font-normal text-muted-foreground">Leave a gap after each appointment.</span></label>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-medium">Minimum notice<Select value={String(draft.minimumNoticeMinutes)} onValueChange={value => value && setDraft({ ...draft, minimumNoticeMinutes: Number(value) })} itemToStringLabel={value => value === '0' ? 'None' : value === '60' ? '1 hour' : `${value} minutes`}><SelectTrigger className="mt-1.5 h-10 w-full"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="0">None</SelectItem><SelectItem value="30">30 minutes</SelectItem><SelectItem value="60">1 hour</SelectItem></SelectContent></Select><span className="mt-1.5 block text-sm font-normal text-muted-foreground">How soon a booking can start.</span></label>
              <label className="text-sm font-medium">Booking window<Select value={String(draft.bookingWindowDays)} onValueChange={value => value && setDraft({ ...draft, bookingWindowDays: Number(value) })} itemToStringLabel={value => `${value} days`}><SelectTrigger className="mt-1.5 h-10 w-full"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="30">30 days</SelectItem><SelectItem value="60">60 days</SelectItem></SelectContent></Select><span className="mt-1.5 block text-sm font-normal text-muted-foreground">How far ahead people can book.</span></label>
            </div>
            <div className="mt-5 flex items-center justify-between gap-4 rounded-xl border border-[#EBEFED] px-4 py-3">
              <div><p className="text-sm font-medium">Avoid calendar conflicts</p><p className="text-sm text-muted-foreground">Block busy times in Google Calendar.</p></div>
              <Switch checked={draft.avoidCalendarConflicts} onCheckedChange={checked => setDraft({ ...draft, avoidCalendarConflicts: checked })} aria-label="Avoid calendar conflicts" />
            </div>
          </section>
          <section className="panel overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-5 sm:px-6">
              <div className="min-w-0">
                <h2 className="panel-title">Date overrides</h2>
                <p className="mt-1 text-sm text-muted-foreground">Close a day or set different hours.</p>
              </div>
              <Button variant="secondary" onClick={() => setOverrideOpen(true)}><Plus data-icon="inline-start" />Add date</Button>
            </div>
            {overrides.length === 0 ? (
              <div className="border-t border-[#EBEFED] px-4 py-10 text-center sm:px-6">
                <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-accent text-primary"><CalendarDays className="size-5" strokeWidth={1.8} /></span>
                <p className="mt-3 text-sm font-semibold">No date overrides</p>
                <p className="mx-auto mt-1 max-w-[240px] text-sm leading-relaxed text-muted-foreground">Add a closed day or custom hours for holidays, training, or one-off changes.</p>
              </div>
            ) : (
              <div className="divide-y divide-[#EBEFED] border-t border-[#EBEFED]">
                {overrides.map(item => (
                  <div key={item.date} className="flex items-center gap-3 px-4 py-3.5 sm:px-6">
                    <span className="flex size-12 shrink-0 flex-col items-center justify-center rounded-xl bg-accent text-xs font-semibold text-primary">{item.date.slice(8)}<span>{new Date(`${item.date}T12:00:00`).toLocaleDateString('en-GB', { month: 'short' }).toUpperCase()}</span></span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{new Date(`${item.date}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
                      <p className="truncate text-sm text-muted-foreground">{item.kind === 'closed' ? `Closed${item.note ? ` · ${item.note}` : ''}` : `${formatClock(item.start ?? '09:00', timeFormat)} – ${formatClock(item.end ?? '17:00', timeFormat)}${item.note ? ` · ${item.note}` : ''}`}</p>
                    </div>
                    <Button variant="ghost" size="icon" aria-label={`Remove override for ${item.date}`} onClick={() => setDraft({ ...draft, dateOverrides: draft.dateOverrides.filter(override => override.date !== item.date) })}><Trash2 className="size-4" /></Button>
                  </div>
                ))}
              </div>
            )}
            <p className="flex items-center gap-2 border-t border-[#EBEFED] px-4 py-3 text-sm text-muted-foreground sm:px-6"><Clock3 className="size-4 shrink-0" strokeWidth={1.8} />Hours apply to the widget and AI agents.</p>
          </section>
        </div>
      </div>
      <OverrideDialog open={overrideOpen} today={today} timeFormat={timeFormat} onOpenChange={setOverrideOpen} onSave={override => setDraft({ ...draft, dateOverrides: [...draft.dateOverrides.filter(item => item.date !== override.date), override] })} />
    </>
  )
}

function OverrideDialog({ open, today, timeFormat, onOpenChange, onSave }: { open: boolean; today: string; timeFormat: '24 hours' | '12 hours'; onOpenChange: (open: boolean) => void; onSave: (override: DateOverride) => void }) {
  const [date, setDate] = React.useState(today)
  const [kind, setKind] = React.useState<'closed' | 'custom'>('closed')
  const [start, setStart] = React.useState('09:00')
  const [end, setEnd] = React.useState('12:00')
  const [note, setNote] = React.useState('')
  const [error, setError] = React.useState('')
  React.useEffect(() => {
    if (!open) return
    setDate(today)
    setKind('closed')
    setStart('09:00')
    setEnd('12:00')
    setNote('')
    setError('')
  }, [open, today])
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[440px] rounded-[18px] p-7">
        <DialogHeader><DialogTitle>Add date override</DialogTitle><DialogDescription>Override your weekly hours for one day.</DialogDescription></DialogHeader>
        <label className="text-sm font-medium">Date<Input className="mt-1.5" type="date" value={date} onChange={event => setDate(event.target.value)} /></label>
        <button type="button" onClick={() => setKind('closed')} className={`rounded-xl border p-4 text-left ${kind === 'closed' ? 'border-primary bg-accent' : ''}`}><p className="font-medium">Closed all day</p><p className="text-sm text-muted-foreground">Block all appointments for this date.</p></button>
        <button type="button" onClick={() => setKind('custom')} className={`rounded-xl border p-4 text-left ${kind === 'custom' ? 'border-primary bg-accent' : ''}`}><p className="font-medium">Custom hours</p><p className="text-sm text-muted-foreground">Set a different start and end time.</p></button>
        {kind === 'custom' && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-medium">Starts<div className="mt-1.5"><TimeSelect className="w-full" value={start} onChange={setStart} label="Override start" timeFormat={timeFormat} /></div></label>
            <label className="text-sm font-medium">Ends<div className="mt-1.5"><TimeSelect className="w-full" value={end} onChange={setEnd} label="Override end" timeFormat={timeFormat} /></div></label>
          </div>
        )}
        <label className="text-sm font-medium">Internal note (optional)<Input className="mt-1.5" value={note} onChange={event => setNote(event.target.value)} placeholder="Staff training" /></label>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <p className="text-sm text-muted-foreground">Existing bookings stay in place.</p>
        <DialogFooter className="border-0 bg-transparent p-0"><Button variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button><Button onClick={() => { if (!date) { setError('Choose a date.'); return } if (kind === 'custom' && (!start || !end || start >= end)) { setError('Choose an end time after the start time.'); return } onSave({ date, kind: kind === 'closed' ? 'closed' : 'custom', start: kind === 'custom' ? start : undefined, end: kind === 'custom' ? end : undefined, note: note.trim() || undefined }); onOpenChange(false) }}>Save override</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function IntegrationsPage() {
  const { workspace, live, refreshIntegrations, testIntegration, setIntegrationConnected, setSimulateCrmFailure, simulateCrmFailure } = useDaymark()
  const [open, setOpen] = React.useState<'calendar' | 'crm' | null>(null)
  const [refreshing, setRefreshing] = React.useState(false)
  const [calendars, setCalendars] = React.useState<Array<{ id: string; name: string }>>([])
  const [calendarId, setCalendarId] = React.useState('')
  const [writeCalendarName, setWriteCalendarName] = React.useState('')
  const [conflictIds, setConflictIds] = React.useState<string[]>(['primary'])
  const connectedCount = Number(workspace.calendar.connected) + Number(workspace.crm.connected)
  const providers = [
    { key: 'calendar' as const, name: 'Google Calendar', role: 'Calendar', copy: 'Check availability and add confirmed appointments to a Daymark calendar on your Google account.', uses: ['Reads busy times before a slot is offered', 'Creates a Daymark calendar and adds confirmed appointments there'], state: workspace.calendar },
    { key: 'crm' as const, name: 'GoHighLevel', role: 'CRM', copy: 'Keep contacts and appointment details up to date in your CRM.', uses: ['Creates or updates the customer contact', 'Adds the appointment to the GoHighLevel calendar'], state: workspace.crm },
  ]
  const selected = providers.find(item => item.key === open) ?? null

  React.useEffect(() => {
    if (!open || !live || !selected?.state.connected) { setCalendars([]); setWriteCalendarName(''); return }
    const provider = open === 'calendar' ? 'google' : 'gohighlevel'
    void fetch(`/api/app/integrations?workspaceId=${workspace.id}&provider=${provider}`).then(async response => {
      const body = await response.json().catch(() => null)
      setCalendars(Array.isArray(body?.calendars) ? body.calendars : [])
      setWriteCalendarName(typeof body?.writeCalendar?.name === 'string' ? body.writeCalendar.name : '')
      setConflictIds(Array.isArray(body?.conflictCalendarIds) && body.conflictCalendarIds.length ? body.conflictCalendarIds.map(String) : ['primary'])
    })
  }, [live, open, selected?.state.connected, workspace.id])

  const refresh = async () => {
    setRefreshing(true)
    try {
      await refreshIntegrations()
      toast('Integration status refreshed')
    } finally {
      setRefreshing(false)
    }
  }

  return (
    <>
      <div className="mb-5 flex items-start justify-between gap-3 sm:mb-6 sm:items-end">
        <div className="min-w-0">
          <h1 className="page-title">Integrations</h1>
          <p className="mt-1 text-muted-foreground">Connect your calendar and keep customer records up to date.</p>
        </div>
        <Button className="shrink-0" variant="secondary" onClick={() => void refresh()} disabled={refreshing} aria-busy={refreshing}>
          <RefreshCw data-icon="inline-start" className={refreshing ? 'animate-spin' : undefined} />
          <span className="hidden sm:inline">Refresh status</span><span className="sm:hidden">Refresh</span>
        </Button>
      </div>

      <section className="panel mb-5 flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <div>
          <p className="text-sm font-medium">{connectedCount} of 2 providers connected</p>
          <p className="mt-0.5 text-sm text-muted-foreground">{connectedCount === 2 ? 'Bookings can update the calendar and CRM.' : 'Connect a provider to start sending live events and contacts.'}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {providers.map(item => (
            <span key={item.key} className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-medium ${item.state.connected ? 'border-[#D3EBDD] bg-[#E7F5EF] text-primary' : 'border-border bg-[#F8FAF9] text-muted-foreground'}`}>
              <IntegrationMark kind={item.key} className="size-4" />
              {item.name}
            </span>
          ))}
        </div>
      </section>

      <div className="grid gap-5 md:grid-cols-2 md:grid-rows-[auto_auto_auto_auto]">
        {providers.map(item => (
          <section key={item.key} className="panel grid gap-5 p-6 md:row-span-4 md:grid-rows-subgrid">
            <div className="flex items-start gap-4">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-border bg-[#F8FAF9]">
                <IntegrationMark kind={item.key} className="size-8" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
                  <div className="min-w-0">
                    <h2 className="text-lg font-semibold leading-6">{item.name}</h2>
                    <p className="text-sm leading-5 text-muted-foreground">{item.role}</p>
                  </div>
                  <StatusBadge status={item.state.connected ? 'Connected' : 'Needs connection'} />
                </div>
              </div>
            </div>
            <p className="min-h-12 text-sm leading-6 text-muted-foreground">{item.copy}</p>
            <dl className="grid gap-3 text-sm">
              <div className="grid grid-cols-[1fr_auto] items-baseline gap-4">
                <dt className="text-muted-foreground">Last sync</dt>
                <dd className="text-right tabular-nums">{item.state.connected ? item.state.lastSync : 'Not connected'}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Used for</dt>
                <dd className="mt-2 grid gap-1.5">
                  {item.uses.map(line => (
                    <p key={line} className="grid grid-cols-[16px_1fr] items-start gap-2">
                      <Check className="mt-0.5 size-4 text-primary" strokeWidth={1.8} />
                      <span>{line}</span>
                    </p>
                  ))}
                </dd>
              </div>
            </dl>
            <div className="flex flex-wrap items-center gap-2 self-end">
              {item.state.connected ? (
                <>
                  <Button variant="secondary" onClick={async () => toast(await testIntegration(item.key))}>Test connection</Button>
                  <Button variant="secondary" onClick={() => setOpen(item.key)}>Manage</Button>
                </>
              ) : (
                <>
                  <Button onClick={() => setIntegrationConnected(item.key, true)}>Connect {item.name}</Button>
                  <Button variant="secondary" onClick={() => setOpen(item.key)}>Manage</Button>
                </>
              )}
            </div>
          </section>
        ))}
      </div>

      <section className="panel mt-5 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-5">
          <div>
            <h2 className="panel-title">Sync history</h2>
            <p className="mt-1 text-sm text-muted-foreground">Recent calendar and CRM updates for this business.</p>
          </div>
        </div>
        {workspace.syncHistory.length > 0 ? (
          <>
            <div className="hidden grid-cols-[1.4fr_1fr_.8fr_.7fr] bg-[#F8FAF9] px-6 py-3 text-sm text-muted-foreground md:grid">
              <span>Event</span><span>Provider</span><span>Time</span><span>Status</span>
            </div>
            {workspace.syncHistory.map(item => (
              <div key={item.id} className="grid gap-2 border-t px-6 py-4 text-sm md:grid-cols-[1.4fr_1fr_.8fr_.7fr] md:items-center md:gap-0">
                <span>{item.event}</span>
                <span className="inline-flex items-center gap-2">
                  <IntegrationMark kind={item.integration === 'Google Calendar' ? 'calendar' : 'crm'} className="size-4" />
                  {item.integration}
                </span>
                <span className="text-muted-foreground">{item.time}</span>
                <StatusBadge status={item.status} />
              </div>
            ))}
          </>
        ) : (
          <div className="border-t px-6 py-10 text-center">
            <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-[#F3F6F4]">
              <RefreshCw className="size-5 text-muted-foreground" strokeWidth={1.8} />
            </span>
            <p className="mt-4 font-medium">{connectedCount ? 'No sync activity yet' : 'Needs connection'}</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">{connectedCount ? 'New bookings will appear here after they are sent to a connected provider.' : 'Live events and contacts are sent only after a provider is connected.'}</p>
          </div>
        )}
      </section>

      <Sheet open={!!open} onOpenChange={value => !value && setOpen(null)}>
        <SheetContent className="flex w-full flex-col gap-0 overflow-y-auto p-0 sm:max-w-[420px]">
          <SheetHeader className="border-b px-5 sm:px-7 py-6">
            <div className="flex items-center gap-3 pr-8">
              {selected && <span className="flex size-11 items-center justify-center rounded-2xl border border-border bg-[#F8FAF9]"><IntegrationMark kind={selected.key} className="size-7" /></span>}
              <div>
                <SheetTitle className="text-[21px]">{selected?.name ?? 'Integration'}</SheetTitle>
                <SheetDescription>Connection settings</SheetDescription>
              </div>
            </div>
          </SheetHeader>
          {selected && (
            <div className="flex flex-1 flex-col gap-4 px-5 sm:px-7 py-6">
              <div className="rounded-xl border p-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-medium">Status</p>
                  <StatusBadge status={selected.state.connected ? 'Connected' : 'Needs connection'} />
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{selected.state.connected ? `Last sync · ${selected.state.lastSync}` : 'Needs connection. Add provider credentials, then connect.'}</p>
              </div>
              <p className="text-sm text-muted-foreground">{selected.copy}</p>
              {live && selected.state.connected && selected.key === 'calendar' && (
                <div className="grid gap-3">
                  <div className="rounded-xl border p-4">
                    <p className="text-sm font-medium">Bookings calendar</p>
                    <p className="mt-1 text-sm text-muted-foreground">{writeCalendarName || 'Daymark will create a calendar on this Google account for confirmed appointments.'}</p>
                  </div>
                  <div className="grid gap-2">
                    <p className="text-sm font-medium">Check busy times on</p>
                    <p className="text-sm text-muted-foreground">Daymark blocks times that are already busy on the calendars you choose.</p>
                    <div className="grid gap-2">
                      {(calendars.length ? calendars : [{ id: 'primary', name: 'Primary calendar' }]).map(item => {
                        const checked = conflictIds.includes(item.id)
                        return (
                          <label key={item.id} className="flex items-center gap-2 text-sm">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => setConflictIds(current => checked ? current.filter(id => id !== item.id) : [...current, item.id])}
                            />
                            {item.name}
                          </label>
                        )
                      })}
                    </div>
                    <Button variant="secondary" disabled={conflictIds.length === 0} onClick={async () => {
                      const response = await fetch('/api/app/integrations', {
                        method: 'POST',
                        headers: { 'content-type': 'application/json' },
                        body: JSON.stringify({ workspaceId: workspace.id, provider: 'google', conflictCalendarIds: conflictIds }),
                      })
                      toast(response.ok ? 'Busy calendars saved' : 'Could not save these calendars.')
                      if (response.ok) await refreshIntegrations()
                    }}>Save busy calendars</Button>
                  </div>
                </div>
              )}
              {live && selected.state.connected && selected.key === 'crm' && (
                <div className="grid gap-2">
                  <label className="text-sm font-medium" htmlFor="provider-calendar">GoHighLevel calendar</label>
                  <Select value={calendarId} onValueChange={value => value && setCalendarId(value)}>
                    <SelectTrigger id="provider-calendar" className="h-10"><SelectValue placeholder={calendars.length ? 'Choose a calendar' : 'No calendars loaded'} /></SelectTrigger>
                    <SelectContent>
                      {calendars.map(item => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <Button variant="secondary" disabled={!calendarId} onClick={async () => {
                    const chosen = calendars.find(item => item.id === calendarId)
                    const response = await fetch('/api/app/integrations', {
                      method: 'POST',
                      headers: { 'content-type': 'application/json' },
                      body: JSON.stringify({ workspaceId: workspace.id, provider: 'gohighlevel', ghlCalendarId: calendarId, ghlCalendarName: chosen?.name }),
                    })
                    toast(response.ok ? 'Calendar saved' : 'Could not save this calendar.')
                    if (response.ok) await refreshIntegrations()
                  }}>Save calendar</Button>
                </div>
              )}
              {!live && selected.key === 'crm' && !selected.state.connected && (
                <div className="flex items-center justify-between rounded-xl border p-4">
                  <div>
                    <p className="text-sm font-medium">Simulate next CRM failure</p>
                    <p className="text-sm text-muted-foreground">The appointment is kept and only this step can be retried.</p>
                  </div>
                  <Switch checked={simulateCrmFailure} onCheckedChange={setSimulateCrmFailure} />
                </div>
              )}
              <div className="mt-auto flex flex-col gap-2 pt-2">
                {selected.state.connected ? (
                  <>
                    <Button variant="secondary" onClick={async () => toast(await testIntegration(selected.key))}>Test connection</Button>
                    <Button variant="ghost" className="text-destructive" onClick={() => { setIntegrationConnected(selected.key, false); setOpen(null) }}>Disconnect</Button>
                  </>
                ) : (
                  <Button onClick={() => { setIntegrationConnected(selected.key, true); setOpen(null) }}>Connect {selected.name}</Button>
                )}
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </>
  )
}

function SettingsPage({ onNavigate }: { onNavigate: (page: string) => void }) {
  const { workspace, workspaces, switchWorkspace, owner, updateOwner, updateProfile, addWorkspace, live, uploadLogo } = useDaymark()
  const [profile, setProfile] = React.useState(workspace.profile)
  const [ownerName, setOwnerName] = React.useState(owner.name)
  const [language, setLanguage] = React.useState(owner.language || 'English (UK)')
  const [setupOpen, setSetupOpen] = React.useState(false)
  const [step, setStep] = React.useState(1)
  const [name, setName] = React.useState('Oakwood Nursery')
  const [location, setLocation] = React.useState('Chorlton, Manchester')
  const [serviceName, setServiceName] = React.useState(workspace.services[0]?.name ?? 'Appointment')
  const canEditBusiness = !live || owner.role === 'Workspace owner'
  const timeZones = React.useMemo(() => {
    const zones = listTimeZones()
    return zones.includes(profile.timezone) ? zones : [profile.timezone, ...zones]
  }, [profile.timezone])
  React.useEffect(() => setProfile(workspace.profile), [workspace])
  React.useEffect(() => { setOwnerName(owner.name); setLanguage(owner.language || 'English (UK)') }, [owner.name, owner.language])
  const saveSettings = async () => {
    try {
      if (canEditBusiness) await updateProfile(profile)
      await updateOwner({ ...owner, name: ownerName, language })
      toast('Settings saved')
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Could not save settings.')
    }
  }
  return (
    <>
      <div className="mb-5 flex items-start justify-between gap-3 sm:mb-6 sm:items-end">
        <div className="min-w-0"><h1 className="page-title">Settings</h1><p className="mt-1 text-muted-foreground">Manage business details, regional preferences and workspaces.</p></div>
        <Button className="shrink-0" onClick={() => { void saveSettings() }}><Check data-icon="inline-start" /><span className="hidden sm:inline">Save changes</span><span className="sm:hidden">Save</span></Button>
      </div>
      <div className="grid gap-5 xl:grid-cols-[1.2fr_.8fr]">
        <div className="space-y-5">
          <section className="panel p-4 sm:p-6">
            <h2 className="panel-title">Business profile</h2>
            <p className="mt-1 text-sm text-muted-foreground">Customers see this information when they book.</p>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div className="flex min-w-0 items-center gap-3"><BusinessMark kind={workspace.kind} src={workspace.logoUrl} /><div className="min-w-0"><p className="font-medium">Business logo</p><p className="text-sm text-muted-foreground">Displayed on your booking page.</p></div></div><label className="inline-flex"><input type="file" accept={live ? 'image/png,image/jpeg,image/webp' : 'image/svg+xml,image/png'} className="sr-only" onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (!file) return; if (!live) { toast('Demo logo kept. Uploaded files are not stored.'); return } void uploadLogo(file).then(() => toast('Logo saved')).catch(error => toast(error instanceof Error ? error.message : 'Could not save this logo.')) }} /><Button variant="secondary" type="button" onClick={event => (event.currentTarget.previousElementSibling as HTMLInputElement | null)?.click()}>Change logo</Button></label></div>
            <label className="mt-4 block text-sm font-medium">Business name<Input className="mt-1.5" value={profile.name} disabled={!canEditBusiness} onChange={event => setProfile({ ...profile, name: event.target.value })} /></label>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-medium">Contact email<Input className="mt-1.5" type="email" placeholder="hello@example.com" value={profile.email} disabled={!canEditBusiness} onChange={event => setProfile({ ...profile, email: event.target.value })} /></label>
              <label className="text-sm font-medium">Phone number<Input className="mt-1.5" type="tel" placeholder="+44 7700 900123" value={profile.phone} disabled={!canEditBusiness} onChange={event => setProfile({ ...profile, phone: event.target.value })} /></label>
            </div>
            <label className="mt-4 block text-sm font-medium">Public location<Input className="mt-1.5" placeholder="Manchester" value={profile.location} disabled={!canEditBusiness} onChange={event => setProfile({ ...profile, location: event.target.value })} /></label>
          </section>
          <section className="panel p-4 sm:p-6">
            <h2 className="panel-title">Regional preferences</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-medium">Time zone
                <Select value={profile.timezone} disabled={!canEditBusiness} onValueChange={value => value && setProfile({ ...profile, timezone: value })}>
                  <SelectTrigger className="mt-1.5 h-10 w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>{timeZones.map(zone => <SelectItem key={zone} value={zone}>{zone.replaceAll('_', ' ')}</SelectItem>)}</SelectContent>
                </Select>
              </label>
              <label className="text-sm font-medium">Time format
                <Select value={profile.timeFormat} disabled={!canEditBusiness} onValueChange={value => value && setProfile({ ...profile, timeFormat: value as typeof profile.timeFormat })}>
                  <SelectTrigger className="mt-1.5 h-10 w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>{TIME_FORMATS.map(format => <SelectItem key={format} value={format}>{format}</SelectItem>)}</SelectContent>
                </Select>
              </label>
            </div>
          </section>
        </div>
        <div className="space-y-5">
          <section className="panel p-4 sm:p-6">
            <h2 className="panel-title">Your workspaces</h2>
            <div className="mt-4 space-y-2">
              {workspaces.map(item => <button key={item.id} onClick={() => switchWorkspace(item.id)} className="flex w-full items-center gap-3 rounded-xl border p-3 text-left"><BusinessMark kind={item.kind} src={item.logoUrl} /><span className="flex-1"><span className="block font-medium">{item.name}</span><span className="text-sm text-muted-foreground">{item.city}</span></span>{item.id === workspace.id ? <StatusBadge status="Active" /> : <span>›</span>}</button>)}
            </div>
            <Button variant="secondary" className="mt-4 w-full" onClick={() => { setStep(1); setSetupOpen(true) }}><Plus data-icon="inline-start" />Add business</Button>
          </section>
          <section className="panel p-4 sm:p-6">
            <h2 className="panel-title">Your profile</h2>
            <div className="mt-4 flex items-center gap-3"><span className="flex size-10 items-center justify-center rounded-full bg-[#EEEBFC] text-sm font-bold text-[#6853B2]">{initials(ownerName) || 'DM'}</span><div><p className="font-medium">{ownerName || owner.name}</p><p className="text-sm text-muted-foreground">{owner.role}</p></div></div>
            <label className="mt-4 block text-sm font-medium">Full name<Input className="mt-1.5" value={ownerName} onChange={event => setOwnerName(event.target.value)} /></label>
            <label className="mt-4 block text-sm font-medium">Email<Input className="mt-1.5" value={owner.email} readOnly /></label>
            <label className="mt-4 block text-sm font-medium">Display language
              <Select value={language} onValueChange={value => value && setLanguage(value)}>
                <SelectTrigger className="mt-1.5 h-10 w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{DISPLAY_LANGUAGES.map(item => <SelectItem key={item} value={item}>{item}</SelectItem>)}</SelectContent>
              </Select>
            </label>
            <p className="mt-4 rounded-xl bg-[#F0F7F4] p-3 text-sm text-[#355D50]">Each workspace keeps its own bookings, leads and availability.</p>
            <InvitePanel />
            {!live && <div className="mt-4 flex gap-2"><Link href="/sign-in"><Button variant="secondary">Sign in</Button></Link><Link href="/create-account"><Button variant="ghost">Create account</Button></Link></div>}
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
              <label className="text-sm font-medium">Booking link<Input className="mt-1.5" readOnly value={`${live && typeof window !== 'undefined' ? window.location.host : 'daymark.example'}/book/${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`} /></label>
              <DialogFooter className="border-0 bg-transparent p-0"><Button variant="ghost" onClick={() => setSetupOpen(false)}>Cancel</Button><Button disabled={!name.trim()} onClick={() => setStep(2)}>Continue</Button></DialogFooter>
            </>
          ) : (
            <>
              <DialogHeader><DialogTitle>Set up your first service</DialogTitle><DialogDescription>Choose how customers can book with {name}.</DialogDescription></DialogHeader>
              <label className="text-sm font-medium">Service name<Input className="mt-1.5" value={serviceName} onChange={event => setServiceName(event.target.value)} /></label>
              <DialogFooter className="border-0 bg-transparent p-0"><Button variant="ghost" onClick={() => setStep(1)}>Back</Button><Button onClick={() => { void addWorkspace({ name, location, serviceName, duration: 30, meetingType: 'In person', daysOpen: [true, true, true, true, true, false, false], openingTime: '09:00', closingTime: '17:00' }).then(() => { setSetupOpen(false); onNavigate('Overview'); toast('Workspace created') }).catch(error => toast(error instanceof Error ? error.message : 'Could not create this business.')) }}>Create workspace</Button></DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
