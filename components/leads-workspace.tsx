'use client'

import * as React from 'react'
import { Mail, Phone, Plus, Search, SlidersHorizontal } from 'lucide-react'
import { toast } from 'sonner'
import { Avatar, ServiceDot, SourceLabel, StatusBadge } from '@/components/status'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { useDaymark } from '@/lib/daymark-store'
import type { Lead, LeadStage } from '@/lib/daymark-types'

const stages: Array<'All leads' | LeadStage> = ['All leads', 'New', 'Follow-up', 'Contacted', 'Booked']

export function LeadsWorkspace({ onBookLead }: { onBookLead: (lead: Lead) => void }) {
  const { leads, addLead, updateLead, workspace } = useDaymark()
  const [query, setQuery] = React.useState('')
  const [stage, setStage] = React.useState<(typeof stages)[number]>('All leads')
  const [selected, setSelected] = React.useState<Lead | null>(null)
  const [createOpen, setCreateOpen] = React.useState(false)
  const [page, setPage] = React.useState(1)
  const rows = leads.filter(lead => (stage === 'All leads' || lead.status === stage) && `${lead.name} ${lead.email}`.toLowerCase().includes(query.toLowerCase()))
  const pageSize = 8
  const pages = Math.max(1, Math.ceil(rows.length / pageSize))
  const visible = rows.slice((page - 1) * pageSize, page * pageSize)
  const liveSelected = selected ? leads.find(lead => lead.id === selected.id) ?? selected : null

  return (
    <>
      <div className="mb-5 flex items-start justify-between gap-3 sm:mb-6 sm:items-end">
        <div className="min-w-0">
          <h1 className="page-title">Leads</h1>
          <p className="mt-1 text-muted-foreground">Track enquiries and turn conversations into bookings.</p>
        </div>
        <Button className="shrink-0" onClick={() => setCreateOpen(true)}><Plus data-icon="inline-start" strokeWidth={1.8} /><span className="hidden sm:inline">Add lead</span><span className="sm:hidden">Add</span></Button>
      </div>
      <section className="panel overflow-hidden">
        <div className="flex flex-col gap-4 border-b border-border p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0 lg:pb-0">
            {stages.map(item => (
              <button key={item} onClick={() => { setStage(item); setPage(1) }} className={`min-h-11 shrink-0 whitespace-nowrap rounded-full px-3 text-sm ${stage === item ? 'bg-accent font-semibold text-primary' : 'text-muted-foreground hover:bg-muted'}`}>
                {item} · {item === 'All leads' ? leads.length : leads.filter(lead => lead.status === item).length}
              </button>
            ))}
          </div>
          <div className="flex min-w-0 gap-2">
            <div className="relative min-w-0 flex-1"><Search className="absolute left-3 top-3 size-4 text-muted-foreground" strokeWidth={1.8} /><Input className="pl-9" value={query} onChange={event => { setQuery(event.target.value); setPage(1) }} placeholder="Search by name or email…" aria-label="Search leads" /></div>
            <Button variant="secondary" className="shrink-0" onClick={() => { setQuery(''); setStage('All leads'); setPage(1) }}><SlidersHorizontal data-icon="inline-start" strokeWidth={1.8} /><span className="hidden sm:inline">Filters</span></Button>
          </div>
        </div>
        {visible.length === 0 ? (
          <div className="flex min-h-56 flex-col items-center justify-center px-6 text-center">
            <h2 className="font-semibold">No leads found</h2>
            <p className="mt-1 text-sm text-muted-foreground">Try a different search or stage.</p>
            <Button variant="secondary" className="mt-4" onClick={() => { setQuery(''); setStage('All leads') }}>Clear filters</Button>
          </div>
        ) : (
          <>
            <div className="hidden grid-cols-[1.4fr_.8fr_1fr_.9fr_1fr_24px] bg-[#F8FAF9] px-6 py-3 text-[12.5px] text-muted-foreground md:grid">
              <span>Contact</span><span>Stage</span><span>Service</span><span>Source</span><span>Last activity</span><span />
            </div>
            {visible.map(lead => (
              <button key={lead.id} onClick={() => setSelected(lead)} className="flex w-full flex-col gap-2 border-t border-[#EBEFED] px-4 py-3 text-left hover:bg-muted/40 md:grid md:h-[68px] md:grid-cols-[1.4fr_.8fr_1fr_.9fr_1fr_24px] md:items-center md:px-6 md:py-0">
                <span className="flex items-center gap-2.5"><Avatar name={lead.name} /><span><span className="block font-medium">{lead.name}</span><span className="text-xs text-muted-foreground">{lead.email}</span></span></span>
                <StatusBadge status={lead.status} />
                <ServiceDot service={lead.service ?? 'Appointment'} />
                <SourceLabel source={lead.source} />
                <span className="text-sm text-muted-foreground">{lead.lastActivity}</span>
              </button>
            ))}
            <div className="flex flex-col gap-3 border-t border-[#EBEFED] px-4 py-3 text-sm text-muted-foreground sm:h-16 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-0">
              <span>Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, rows.length)} of {rows.length} leads</span>
              <div className="flex gap-1 overflow-x-auto">{Array.from({ length: Math.min(pages, 8) }, (_, index) => <button key={index} onClick={() => setPage(index + 1)} className={`grid size-[30px] shrink-0 place-items-center rounded-[7px] ${page === index + 1 ? 'bg-accent font-semibold text-primary' : ''}`}>{index + 1}</button>)}</div>
            </div>
          </>
        )}
      </section>
      <LeadDetailSheet lead={liveSelected} onClose={() => setSelected(null)} onBook={() => { if (liveSelected) { onBookLead(liveSelected); setSelected(null) } }} onSave={async patch => { if (!liveSelected) return; await updateLead(liveSelected.id, patch) }} />
      <AddLeadSheet open={createOpen} onOpenChange={setCreateOpen} businessName={workspace.name} existing={leads} onSave={async input => {
        const lead = await addLead(input)
        setSelected(lead)
        toast('Lead added')
      }} />
    </>
  )
}

function LeadDetailSheet({ lead, onClose, onBook, onSave }: { lead: Lead | null; onClose: () => void; onBook: () => void; onSave: (patch: Partial<Lead>) => Promise<void> }) {
  const { serviceList, workspace } = useDaymark()
  const [editing, setEditing] = React.useState(false)
  const [name, setName] = React.useState('')
  const [email, setEmail] = React.useState('')
  const [phone, setPhone] = React.useState('')
  const [error, setError] = React.useState('')

  React.useEffect(() => {
    setEditing(false)
    setError('')
    setName(lead?.name ?? '')
    setEmail(lead?.email ?? '')
    setPhone(lead?.phone ?? '')
  }, [lead])

  return (
    <Sheet open={!!lead} onOpenChange={open => !open && onClose()}>
      <SheetContent className="flex w-full flex-col gap-0 overflow-y-auto p-0 sm:max-w-[420px]">
        <SheetHeader className="border-b border-border px-5 sm:px-7 py-6">
          <SheetTitle className="text-[21px]">Lead details</SheetTitle>
          <SheetDescription>Contact #{lead?.id}</SheetDescription>
        </SheetHeader>
        {lead && (
          <div className="flex flex-1 flex-col gap-5 px-5 sm:px-7 py-6">
            <div className="flex items-start gap-3">
              <Avatar name={lead.name} size={44} />
              <div className="min-w-0 flex-1"><p className="font-semibold">{lead.name}</p><p className="text-sm text-muted-foreground">Added {lead.created === '2027-01-19' ? 'today' : lead.created} · {lead.lastActivity}</p></div>
              <StatusBadge status={lead.status} />
            </div>
            {editing ? (
              <div className="grid gap-3">
                <label className="text-sm font-medium">Full name<Input className="mt-1.5" value={name} onChange={event => setName(event.target.value)} /></label>
                <label className="text-sm font-medium">Email address<Input className="mt-1.5" type="email" value={email} onChange={event => setEmail(event.target.value)} aria-invalid={Boolean(error)} /></label>
                <label className="text-sm font-medium">Phone number<Input className="mt-1.5" value={phone} onChange={event => setPhone(event.target.value)} /></label>
                {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
              </div>
            ) : (
              <>
                <p className="flex items-center gap-2 text-sm"><Mail className="size-4 text-muted-foreground" strokeWidth={1.8} />{lead.email}</p>
                <p className="flex items-center gap-2 text-sm"><Phone className="size-4 text-muted-foreground" strokeWidth={1.8} />{lead.phone || 'No phone number'}</p>
              </>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-medium">Stage
                <Select value={lead.status} onValueChange={value => { if (!value) return; void onSave({ status: value as LeadStage }).catch(error => setError(error instanceof Error ? error.message : 'Could not update this contact.')) }}>
                  <SelectTrigger className="mt-1.5 h-10 w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>{(['New', 'Follow-up', 'Contacted', 'Booked'] as LeadStage[]).map(item => <SelectItem key={item} value={item}>{item}</SelectItem>)}</SelectContent>
                </Select>
              </label>
              <label className="text-sm font-medium">Service
                <Select value={lead.service ?? serviceList[0]?.name ?? ''} onValueChange={value => { if (!value) return; void onSave({ service: value }).catch(error => setError(error instanceof Error ? error.message : 'Could not update this contact.')) }}>
                  <SelectTrigger className="mt-1.5 h-10 w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>{serviceList.map(item => <SelectItem key={item.id} value={item.name}>{item.name}</SelectItem>)}</SelectContent>
                </Select>
              </label>
            </div>
            <div className="flex items-center justify-between text-sm"><span className="text-muted-foreground">Source</span><SourceLabel source={lead.source} /></div>
            <div className="flex items-center justify-between text-sm"><span>GoHighLevel</span><StatusBadge status={!workspace.crm.connected ? 'Needs connection' : lead.crmSynced ? 'Synced' : 'Retry needed'} /></div>
            {error && !editing && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <div className="rounded-xl bg-[#F8FAF9] p-4"><p className="text-sm font-semibold">Enquiry</p><p className="mt-2 text-sm leading-relaxed text-muted-foreground">“{lead.enquiry || 'I would love to learn more about availability and arrange a visit.'}”</p></div>
            <div>
              <p className="mb-3 text-sm font-semibold">Activity</p>
              <ol className="space-y-3 text-sm">
                <li>Enquiry received · {lead.lastActivity} · {lead.source}</li>
                <li>Contact {!workspace.crm.connected ? 'not connected to GoHighLevel' : lead.crmSynced ? 'synced to GoHighLevel' : 'waiting to sync'}</li>
              </ol>
            </div>
          </div>
        )}
        <div className="mt-auto flex flex-wrap justify-between gap-2 border-t border-border px-5 py-5 sm:px-7">
          <Button variant="secondary" onClick={() => {
            if (!lead) return
            if (!editing) { setEditing(true); return }
            if (!name.trim() || !/^\S+@\S+\.\S+$/.test(email)) { setError('Enter a name and a complete email address.'); return }
            void onSave({ name: name.trim(), email: email.trim().toLowerCase(), phone }).then(() => {
              setEditing(false)
              setError('')
              toast('Contact updated')
            }).catch(error => setError(error instanceof Error ? error.message : 'Could not update this contact.'))
          }}>{editing ? 'Save contact' : 'Edit contact'}</Button>
          <Button onClick={onBook}>Book appointment</Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}

function AddLeadSheet({ open, onOpenChange, businessName, existing, onSave }: { open: boolean; onOpenChange: (open: boolean) => void; businessName: string; existing: Lead[]; onSave: (lead: Omit<Lead, 'id' | 'created' | 'status' | 'lastActivity' | 'crmSynced'> & { status?: LeadStage; crmSynced?: boolean }) => Promise<void> }) {
  const { serviceList, workspace } = useDaymark()
  const [name, setName] = React.useState('')
  const [email, setEmail] = React.useState('')
  const [phone, setPhone] = React.useState('+44 ')
  const [stage, setStage] = React.useState<LeadStage>('New')
  const [service, setService] = React.useState(serviceList[0]?.name ?? '')
  const [note, setNote] = React.useState('')
  const [sync, setSync] = React.useState(true)
  const [error, setError] = React.useState('')

  React.useEffect(() => {
    if (open && serviceList[0] && !serviceList.some(item => item.name === service)) setService(serviceList[0].name)
  }, [open, service, serviceList])

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col gap-0 overflow-y-auto p-0 sm:max-w-[420px]">
        <SheetHeader className="border-b border-border px-5 sm:px-7 py-6">
          <SheetTitle className="text-[21px]">Add lead</SheetTitle>
          <SheetDescription>Add a contact to {businessName}.</SheetDescription>
        </SheetHeader>
        <form className="flex flex-1 flex-col gap-4 px-5 sm:px-7 py-6" onSubmit={event => {
          event.preventDefault()
          if (!name.trim() || !/^\S+@\S+\.\S+$/.test(email)) { setError('Enter a name and a complete email address.'); return }
          if (existing.some(lead => lead.email.toLowerCase() === email.trim().toLowerCase())) { setError(`A lead with this email already exists in ${businessName}.`); return }
          void onSave({ name: name.trim(), email: email.trim().toLowerCase(), phone, source: 'Manual', service, enquiry: note || 'Added by the team.', note, status: stage, crmSynced: sync && workspace.crm.connected }).then(() => {
            onOpenChange(false)
            setName(''); setEmail(''); setNote(''); setError('')
          }).catch(error => setError(error instanceof Error ? error.message : 'Could not add this lead.'))
        }}>
          <label className="text-sm font-medium">Full name<Input className="mt-1.5" value={name} onChange={event => setName(event.target.value)} required /></label>
          <label className="text-sm font-medium">Email address<Input className="mt-1.5" type="email" value={email} onChange={event => setEmail(event.target.value)} required aria-invalid={Boolean(error)} /></label>
          <label className="text-sm font-medium">Phone number <span className="font-normal text-muted-foreground">(optional)</span><Input className="mt-1.5" value={phone} onChange={event => setPhone(event.target.value)} /></label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-medium">Stage<Select value={stage} onValueChange={value => value && setStage(value as LeadStage)}><SelectTrigger className="mt-1.5 h-10 w-full"><SelectValue /></SelectTrigger><SelectContent>{(['New', 'Follow-up', 'Contacted'] as LeadStage[]).map(item => <SelectItem key={item} value={item}>{item}</SelectItem>)}</SelectContent></Select></label>
            <label className="text-sm font-medium">Service<Select value={service || serviceList[0]?.name || null} onValueChange={value => value && setService(value)}><SelectTrigger className="mt-1.5 h-10 w-full"><SelectValue /></SelectTrigger><SelectContent>{serviceList.map(item => <SelectItem key={item.id} value={item.name}>{item.name}</SelectItem>)}</SelectContent></Select></label>
          </div>
          <label className="text-sm font-medium">Internal note <span className="font-normal text-muted-foreground">(optional)</span><Textarea className="mt-1.5" value={note} onChange={event => setNote(event.target.value)} placeholder="Enter a follow-up reminder or question…" /></label>
          <div className="flex items-center justify-between rounded-xl border border-border p-4"><div><p className="text-sm font-medium">Sync with GoHighLevel</p><p className="text-sm text-muted-foreground">Create or update this contact in the CRM.</p></div><Switch checked={sync} onCheckedChange={setSync} aria-label="Sync with GoHighLevel" /></div>
          <p className="rounded-xl bg-[#F0F7F4] p-3 text-sm text-[#355D50]">Leads entered by your team are marked as Manual.</p>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <div className="mt-auto flex justify-end gap-2 pt-4">
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit">Save lead</Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  )
}
