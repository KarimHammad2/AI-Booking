'use client'

import * as React from 'react'
import { Check, Clock3, Play, RotateCcw, Search, Waypoints } from 'lucide-react'
import { toast } from 'sonner'
import { StatusBadge } from '@/components/status'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useDaymark } from '@/lib/daymark-store'
import type { Booking } from '@/lib/daymark-types'

export function AgentWorkspace({ onOpenBooking }: { onOpenBooking: (booking: Booking) => void }) {
  const { getAvailableTimes, addBooking, workspace, addAgentLog, retryBookingSync, serviceList } = useDaymark()
  const [tab, setTab] = React.useState('Simulator')
  const [mode, setMode] = React.useState<'WebMCP' | 'Remote MCP'>('WebMCP')
  const [stage, setStage] = React.useState(0)
  const [busy, setBusy] = React.useState(false)
  const [completed, setCompleted] = React.useState<Booking | null>(null)
  const [heldTime, setHeldTime] = React.useState<string | null>(null)
  const [query, setQuery] = React.useState('')
  const demoService = serviceList.find(item => item.active && item.channels.ai) ?? serviceList[0]
  const times = demoService ? getAvailableTimes('2027-01-22', demoService.name) : []
  const liveCompleted = completed ? workspace.bookings.find(booking => booking.id === completed.id) ?? completed : null
  const demoTime = liveCompleted?.time ?? heldTime ?? (times.includes('10:30') ? '10:30' : times[0] ?? '10:30')
  const morning = ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30']
  const morningCount = morning.filter(slot => times.includes(slot) || slot === demoTime).length

  const reset = () => { setStage(0); setCompleted(null); setHeldTime(null); setBusy(false) }

  const confirm = async () => {
    if (completed || busy) return
    setBusy(true)
    try {
      if (!demoService) throw new Error('No bookable service')
      const booking = await addBooking({ name: 'Alex Morgan', email: 'alex@example.com', phone: '', service: demoService.name, date: '2027-01-22', time: demoTime, duration: demoService.duration, source: 'AI agent', location: demoService.location }, 'AI agent')
      setCompleted(booking)
      setStage(4)
      addAgentLog({ time: 'Today, 09:00', connection: mode, customer: 'Alex Morgan', service: demoService.name, outcome: 'Confirmed' })
      toast(booking.crmSynced ? 'Booking confirmed and synced' : 'Booking kept. GoHighLevel needs a retry.')
    } catch {
      toast('That time is no longer available')
    } finally {
      setBusy(false)
    }
  }

  const logs = workspace.agentLogs.filter(item => `${item.customer} ${item.service}`.toLowerCase().includes(query.toLowerCase()))

  return (
    <>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div><h1 className="page-title">AI agents</h1><p className="mt-1 text-muted-foreground">Test how an AI assistant books an appointment for a customer.</p></div>
        <Button variant="secondary" onClick={() => { setTab('Simulator'); reset() }}><RotateCcw data-icon="inline-start" strokeWidth={1.8} />{tab === 'Simulator' ? 'Reset test' : 'Run test'}</Button>
      </div>
      <div className="mb-5 flex gap-6 border-b">
        {['Simulator', 'Connections', 'Activity log'].map(item => <button key={item} onClick={() => setTab(item)} className={`pb-3 text-sm ${tab === item ? 'border-b-2 border-primary font-semibold text-primary' : 'text-muted-foreground'}`}>{item}</button>)}
      </div>
      {tab === 'Simulator' && (
        <div className="grid gap-5 xl:grid-cols-[1.75fr_1fr]">
          <section className="panel overflow-hidden">
            <div className="flex h-[66px] items-center justify-between border-b px-6">
              <h2 className="panel-title">Customer conversation</h2>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">Test with
                <Select value={mode} onValueChange={value => value && setMode(value as typeof mode)}><SelectTrigger className="h-9 w-[140px]"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="WebMCP">WebMCP</SelectItem><SelectItem value="Remote MCP">Remote MCP</SelectItem></SelectContent></Select>
              </div>
            </div>
            <div className="flex min-h-[520px] flex-col gap-5 p-6">
              <div className="flex justify-end gap-3"><div className="max-w-[80%] rounded-[14px] rounded-tr-[3px] bg-[#EAF4EF] px-4 py-3">Can I book a {(demoService?.name ?? 'appointment').toLowerCase()} this Friday morning?</div><span className="flex size-9 items-center justify-center rounded-full bg-[#FCEDE3] text-xs font-semibold text-[#A14E2A]">AM</span></div>
              {stage >= 0 && (
                <div className="flex gap-3">
                  <span className="flex size-[33px] items-center justify-center rounded-[11px] bg-[#F0EEFE] text-[#5F4FA2]"><Waypoints className="size-4" strokeWidth={1.8} /></span>
                  <div>
                    <p>Which time on Friday, 22 January works for you?</p>
                    <div className="mt-3 flex flex-wrap gap-2">{morning.map(slot => <button key={slot} disabled={!times.includes(slot) && slot !== demoTime} onClick={() => { if (slot === demoTime || times.includes(slot)) { setHeldTime(slot); setStage(1) } }} className={`h-9 rounded-[9px] border px-3 text-sm ${slot === demoTime && stage >= 1 ? 'border-primary bg-accent text-primary' : 'border-border'} ${!times.includes(slot) && liveCompleted ? 'line-through opacity-50' : ''}`}>{slot === demoTime && stage >= 1 && <Check className="mr-1 inline size-3.5" />}{slot}</button>)}</div>
                  </div>
                </div>
              )}
              {stage >= 1 && <div className="flex justify-end gap-3"><div className="max-w-[80%] rounded-[14px] rounded-tr-[3px] bg-[#EAF4EF] px-4 py-3">{demoTime}, please. I’m Alex Morgan. My email is alex@example.com.</div><span className="flex size-9 items-center justify-center rounded-full bg-[#FCEDE3] text-xs font-semibold text-[#A14E2A]">AM</span></div>}
              {stage >= 1 && stage < 2 && <Button className="ml-12 w-fit" onClick={() => setStage(2)}>Continue to review</Button>}
              {stage >= 2 && (
                <div className="flex gap-3">
                  <span className="flex size-[33px] items-center justify-center rounded-[11px] bg-[#F0EEFE] text-[#5F4FA2]"><Waypoints className="size-4" strokeWidth={1.8} /></span>
                  <div className="w-full max-w-[510px]">
                    <p>{liveCompleted ? `Your ${(demoService?.name ?? 'appointment').toLowerCase()} is booked, Alex. Here are the details.` : `Shall I book this ${(demoService?.name ?? 'appointment').toLowerCase()} for you, Alex?`}</p>
                    <div className="mt-4 rounded-xl border border-[#DCE7E1] p-4">
                      <div className="flex items-center gap-3"><span className="grid size-[47px] place-items-center rounded-[9px] border border-[#D8E9E0] bg-[#F0F7F3] text-center text-primary"><span className="text-[10px] font-semibold">JAN</span><b className="text-xl leading-none">22</b></span><div><p className="font-semibold">{demoService?.name ?? 'Appointment'} at {workspace.name}</p><p className="text-sm text-muted-foreground">Friday, 22 January 2027 · {demoTime} GMT</p></div></div>
                      <p className="mt-3 text-sm text-muted-foreground">{demoService?.location ?? workspace.profile.location}</p>
                      {liveCompleted ? <div className="mt-4 flex items-center gap-3"><StatusBadge status="Confirmed" /><button className="text-sm font-semibold text-primary" onClick={() => onOpenBooking(liveCompleted)}>View booking →</button></div> : <div className="mt-4 flex gap-2 border-t pt-4"><Button onClick={confirm} disabled={busy} aria-busy={busy}>{busy ? 'Confirming…' : <><Check data-icon="inline-start" />Confirm booking</>}</Button><Button variant="secondary" onClick={() => setStage(0)}>Change time</Button></div>}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>
          <section className="panel overflow-hidden">
            <div className="flex h-[66px] items-center justify-between border-b px-6"><h2 className="panel-title">Booking steps</h2><span className="rounded-full bg-[#F0EDFD] px-2.5 py-1 text-xs text-[#634DA7]">Simulation</span></div>
            <ol className="p-6">
              {[
                { title: 'Service found', detail: `${demoService?.name ?? 'Service'} · ${demoService?.duration ?? 30} minutes`, done: stage >= 0 },
                { title: 'Availability checked', detail: `${morningCount} morning slots on Friday, 22 January`, done: stage >= 0 },
                { title: 'Details collected', detail: 'Alex Morgan · alex@example.com', done: stage >= 1 },
                { title: liveCompleted ? 'Customer confirmed' : 'Waiting for confirmation', detail: liveCompleted ? `Approved for ${demoTime} on Friday, 22 January` : 'The customer needs to approve the time.', done: Boolean(liveCompleted), waiting: stage >= 2 && !liveCompleted },
                { title: 'Calendar event created', detail: 'Google Calendar', done: Boolean(liveCompleted?.calendarSynced) },
                { title: liveCompleted && !liveCompleted.crmSynced ? 'CRM sync needs a retry' : 'Lead and appointment synced', detail: 'GoHighLevel', done: Boolean(liveCompleted?.crmSynced) },
              ].map((step, index) => (
                <li key={step.title} className="relative flex gap-3 pb-6 last:pb-0">
                  <span className={`relative z-10 flex size-[26px] items-center justify-center rounded-full ${step.done ? 'bg-[#DEF4E9] text-primary' : step.waiting ? 'bg-[#FFF3DB] text-[#975F13]' : 'border border-border bg-[#F7F9F8] text-muted-foreground'}`}>{step.done ? <Check className="size-3.5" /> : step.waiting ? <Clock3 className="size-3.5" /> : index + 1}</span>
                  {index < 5 && <span className="absolute left-[12px] top-7 h-[calc(100%-12px)] border-l border-dashed border-[#D3DDD8]" />}
                  <div><p className={`font-medium ${step.waiting ? 'text-[#8D580E]' : ''}`}>{step.title}</p><p className="text-sm text-muted-foreground">{step.detail}</p></div>
                </li>
              ))}
            </ol>
            {liveCompleted && !liveCompleted.crmSynced && <div className="px-6 pb-4"><Button variant="soft" onClick={async () => { await retryBookingSync(liveCompleted.id, 'crm'); toast('GoHighLevel retry finished') }}>Retry GoHighLevel</Button></div>}
            <p className="border-t px-6 py-4 text-sm text-muted-foreground">This test uses demo data. Your live calendar and CRM stay unchanged.</p>
          </section>
        </div>
      )}
      {tab === 'Connections' && (
        <div className="space-y-5">
          <div className="grid gap-5 md:grid-cols-2">
            {[{ name: 'WebMCP', copy: 'A supported browser assistant can use the tools on your booking page.', meta: 'Website tools', value: '3 available' }, { name: 'Remote MCP', copy: 'A connected assistant can request an appointment from outside your website.', meta: 'Demo endpoint', value: `/mcp/${workspace.slug}` }].map(item => (
              <section key={item.name} className="panel p-6">
                <div className="flex items-start justify-between"><h2 className="text-lg font-semibold">{item.name}</h2><span className="rounded-full bg-[#F0EDFD] px-2.5 py-1 text-xs text-[#634DA7]">Simulation</span></div>
                <p className="mt-2 text-sm text-muted-foreground">{item.copy}</p>
                <p className="mt-4 flex justify-between text-sm"><span className="text-muted-foreground">{item.meta}</span>{item.value}</p>
                <div className="mt-4 flex gap-2"><Button variant="ghost" onClick={() => { setTab('Simulator'); setMode(item.name as typeof mode) }}><Play className="size-4" />Test booking</Button><Button variant="secondary" onClick={() => toast(`${item.name}: ${item.copy}`)}>Details</Button></div>
              </section>
            ))}
          </div>
          <section className="panel p-6">
            <h2 className="panel-title">Booking permissions</h2>
            <p className="mt-1 text-sm text-muted-foreground">Both connection types use the same service and availability rules.</p>
            <div className="mt-5 grid gap-4 md:grid-cols-3">{[['List public services', 'Show bookable appointments.'], ['Check availability', 'Display open times only.'], ['Create a booking', 'Require customer confirmation.']].map(([title, copy]) => <div key={title}><p className="font-medium">{title}</p><p className="text-sm text-muted-foreground">{copy}</p><p className="mt-2 text-sm text-primary">Enabled</p></div>)}</div>
            <details className="mt-5 rounded-xl border p-4"><summary className="cursor-pointer font-medium">REST API · Technical details</summary><p className="mt-2 text-sm text-muted-foreground">Demo requests for services, times and bookings. No live endpoint is called.</p></details>
          </section>
        </div>
      )}
      {tab === 'Activity log' && (
        <section className="panel overflow-hidden">
          <div className="flex flex-wrap gap-3 border-b p-4">
            <Select defaultValue="7"><SelectTrigger className="h-10 w-[140px]"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="7">Last 7 days</SelectItem></SelectContent></Select>
            <div className="relative ml-auto min-w-[220px]"><Search className="absolute left-3 top-3 size-4 text-muted-foreground" /><Input className="pl-9" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search test runs…" aria-label="Search test runs" /></div>
          </div>
          {logs.map(item => <div key={item.id} className="grid grid-cols-[1fr_1fr_1fr_1fr_.8fr] items-center border-t px-6 py-4 text-sm"><span>{item.time}</span><span>{item.connection}</span><span>{item.customer}</span><span>{item.service}</span><StatusBadge status={item.outcome} /></div>)}
          <p className="border-t px-6 py-4 text-sm text-muted-foreground">This log contains simulated requests. Live calendars and contacts stay unchanged.</p>
        </section>
      )}
    </>
  )
}
