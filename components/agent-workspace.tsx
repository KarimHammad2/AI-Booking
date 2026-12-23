'use client'

import * as React from 'react'
import { Check, Clock3, Copy, ExternalLink, Play, RotateCcw, Search } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { detectWebMcpSupport } from '@/components/webmcp-bridge'
import { useDaymark } from '@/lib/daymark-store'
import type { Booking } from '@/lib/daymark-types'

type Tab = 'setup' | 'simulator' | 'activity'
type Connection = 'webmcp' | 'remote_mcp'
type Scenario = 'normal' | 'full_day' | 'slot_taken' | 'provider_failure'
type Period = 'morning' | 'afternoon' | 'day'

type ConnectionState = {
  settings: { website_ai_enabled: boolean; remote_mcp_enabled: boolean; enquiry_enabled: boolean }
  business: { slug: string; name: string; timezone: string; booking_url: string; connection_url: string }
  installation: { published: boolean; last_seen_at: string | null; last_seen_origin: string | null }
  services: Array<{ id: string; name: string; duration_minutes: number; website_ai: boolean; remote_mcp: boolean }>
  website: ChannelCard
  remote: ChannelCard
  clients: Array<{ id: string; name: string; revoked_at: string | null; created_at: string }>
}

type ChannelCard = {
  status: string
  tools: string[]
  tool_count: number
  last_booking: { confirmed_at: string; public_reference: string } | null
  check: { checked_at: string; passed: string[]; failure: string | null; next_action: string | null; browser_supported: boolean | null } | null
}

type Offer = {
  kind: 'available' | 'period_full' | 'alternatives' | 'none'
  slots: Array<{ start: string; local_date: string; local_time: string }>
  alternatives: Array<{ start: string; local_date: string; local_time: string }>
  dayFull: boolean
  periodFull: boolean
}

type SimState = {
  journeyId: string
  service: { id: string; name: string; duration_minutes: number; location: string }
  timezone: string
  date: string
  period: Period
  offer: Offer
  enquiry_enabled: boolean
  stage: 'offer' | 'details' | 'review' | 'confirmed' | 'failed'
  selected?: { start: string; local_date: string; local_time: string }
  name: string
  email: string
  phone: string
  result?: { calendar_result: string; crm_result: string; date: string; time: string; timezone: string }
  error?: string
}

type ActivityRow = {
  id: string
  created_at: string
  connection: string
  service: string
  outcome: string
  customer: string | null
  booking_id?: string | null
  booking_reference?: string | null
  date?: string | null
  time?: string | null
}

const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'setup', label: 'Setup' },
  { id: 'simulator', label: 'Simulator' },
  { id: 'activity', label: 'Activity' },
]

function statusTone(status: string) {
  if (status === 'Verified') return 'bg-[#E6F5EB] text-[#176449]'
  if (status === 'Needs attention') return 'bg-[#FDEDE9] text-[#A53222]'
  if (status === 'Off') return 'bg-[#F0F3F2] text-[#566C63]'
  if (status === 'Setup required') return 'bg-[#FFF3DB] text-[#8D560C]'
  return 'bg-[#F0EDFD] text-[#634DA7]'
}

function formatWhen(value?: string | null) {
  if (!value) return 'Not checked yet'
  return new Date(value).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })
}

async function api(path: string, init?: RequestInit) {
  const response = await fetch(path, init)
  const payload = await response.json().catch(() => null)
  if (!response.ok) throw new Error(payload?.error?.message ?? 'The request could not be completed.')
  return payload
}

export function AgentWorkspace({ onOpenBooking }: { onOpenBooking: (booking: Booking) => void }) {
  const { workspace, live } = useDaymark()
  const [tab, setTab] = React.useState<Tab>('setup')
  const [state, setState] = React.useState<ConnectionState | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState('')
  const [busy, setBusy] = React.useState('')
  const [issuedToken, setIssuedToken] = React.useState('')
  const [connection, setConnection] = React.useState<Connection>('webmcp')
  const [serviceId, setServiceId] = React.useState('')
  const [scenario, setScenario] = React.useState<Scenario>('normal')
  const [sim, setSim] = React.useState<SimState | null>(null)
  const [activityView, setActivityView] = React.useState<'live' | 'test'>('live')
  const [activity, setActivity] = React.useState<{ rows: ActivityRow[]; total: number }>({ rows: [], total: 0 })
  const [query, setQuery] = React.useState('')
  const [statusFilter, setStatusFilter] = React.useState('all')
  const [connectionFilter, setConnectionFilter] = React.useState('all')
  const [serviceFilter, setServiceFilter] = React.useState('all')
  const [page, setPage] = React.useState(1)
  const [openRow, setOpenRow] = React.useState<string | null>(null)
  const [timeline, setTimeline] = React.useState<Array<{ at: string; kind: string; detail: string }>>([])
  const [activityLoading, setActivityLoading] = React.useState(false)
  const [focusJourneyId, setFocusJourneyId] = React.useState<string | null>(null)
  const browserSupported = typeof window !== 'undefined' ? detectWebMcpSupport() : false

  const writeUrl = React.useCallback((next: Tab, extra?: Record<string, string>) => {
    const params = new URLSearchParams(window.location.search)
    params.set('view', 'ai-bookings')
    params.set('tab', next)
    if (extra) Object.entries(extra).forEach(([key, value]) => params.set(key, value))
    window.history.replaceState({}, '', `/dashboard?${params}`)
  }, [])

  const loadSetup = React.useCallback(async () => {
    if (!live) return
    setLoading(true)
    try {
      const payload = await api(`/api/app/ai-bookings?workspaceId=${workspace.id}`) as ConnectionState
      setState(payload)
      setServiceId(current => current || payload.services.find(item => item.website_ai || item.remote_mcp)?.id || payload.services[0]?.id || '')
      setError('')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not load AI bookings.')
    } finally {
      setLoading(false)
    }
  }, [live, workspace.id])

  const loadActivity = React.useCallback(async (view = activityView, nextPage = page) => {
    if (!live) return
    setActivityLoading(true)
    try {
      const params = new URLSearchParams({
        workspaceId: workspace.id,
        view: 'activity',
        environment: view,
        page: String(nextPage),
        q: query,
      })
      if (statusFilter !== 'all') params.set('status', statusFilter)
      if (connectionFilter !== 'all') params.set('connection', connectionFilter)
      if (serviceFilter !== 'all') params.set('service', serviceFilter)
      const from = new Date()
      from.setDate(from.getDate() - 7)
      params.set('from', from.toISOString())
      const payload = await api(`/api/app/ai-bookings?${params}`) as { rows: ActivityRow[]; total: number }
      setActivity(payload)
    } finally {
      setActivityLoading(false)
    }
  }, [activityView, connectionFilter, live, page, query, serviceFilter, statusFilter, workspace.id])

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const next = params.get('tab')
    if (next === 'simulator' || next === 'activity' || next === 'setup') setTab(next)
    if (params.get('activity') === 'test') setActivityView('test')
    if (params.get('id')) setFocusJourneyId(params.get('id'))
    void loadSetup()
  }, [loadSetup])

  React.useEffect(() => {
    if (tab === 'activity') void loadActivity().catch(caught => setError(caught instanceof Error ? caught.message : 'Could not load activity.'))
  }, [tab, loadActivity])

  React.useEffect(() => {
    if (tab !== 'activity' || !focusJourneyId || activityLoading) return
    const match = activity.rows.find(row => row.id === focusJourneyId)
    if (!match || openRow === match.id) return
    setOpenRow(match.id)
    void api(`/api/app/ai-bookings?workspaceId=${workspace.id}&view=activity&environment=${activityView}&journeyId=${match.id}`).then(payload => setTimeline(payload.events ?? []))
  }, [activity.rows, activityLoading, activityView, focusJourneyId, openRow, tab, workspace.id])

  const mutate = async (body: Record<string, unknown>) => {
    setBusy(String(body.action ?? 'save'))
    try {
      const payload = await api('/api/app/ai-bookings', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ workspaceId: workspace.id, ...body }) })
      if (payload.settings) setState(payload)
      return payload
    } finally {
      setBusy('')
    }
  }

  const verifyWebsite = async () => {
    const supported = detectWebMcpSupport()
    let browser: { supported: boolean; tools: string[]; availability: boolean } = { supported, tools: [], availability: false }
    if (supported && state) {
      browser = await new Promise(resolve => {
        const iframe = document.createElement('iframe')
        iframe.src = `/book/${state.business.slug}?daymark_verify=1`
        iframe.title = 'Website AI booking verification'
        iframe.style.display = 'none'
        const timer = window.setTimeout(() => {
          window.removeEventListener('message', onMessage)
          iframe.remove()
          resolve({ supported: true, tools: [], availability: false })
        }, 8000)
        const onMessage = (event: MessageEvent) => {
          if (event.origin !== window.location.origin || event.data?.type !== 'webmcp-verify') return
          window.clearTimeout(timer)
          window.removeEventListener('message', onMessage)
          iframe.remove()
          resolve({ supported: Boolean(event.data.supported), tools: event.data.tools ?? [], availability: Boolean(event.data.availability) })
        }
        window.addEventListener('message', onMessage)
        document.body.appendChild(iframe)
      })
    }
    const payload = await mutate({ action: 'verify', channel: 'webmcp', browser })
    setState(payload)
    toast(payload.website?.status === 'Verified' ? 'Website AI booking verified.' : payload.website?.check?.failure ?? 'Website AI booking still needs a compatible browser check.')
  }

  const startSim = async () => {
    const payload = await mutate({ action: 'simulate_start', connection, serviceId, scenario, period: 'morning' })
    setSim({
      journeyId: payload.journey.id,
      service: payload.service,
      timezone: payload.timezone,
      date: payload.date,
      period: payload.period,
      offer: payload.offer,
      enquiry_enabled: payload.enquiry_enabled,
      stage: payload.offer.kind === 'none' ? 'failed' : 'offer',
      name: '',
      email: '',
      phone: '',
      error: payload.offer.kind === 'none' ? 'No suitable times are available in the booking window.' : undefined,
    })
    setTab('simulator')
    writeUrl('simulator')
  }

  const primary = tab === 'setup'
    ? <Button onClick={() => { setTab('simulator'); writeUrl('simulator'); void startSim() }}><Play data-icon="inline-start" />Simulate booking</Button>
    : tab === 'simulator'
      ? <Button variant="secondary" onClick={() => { setSim(null); writeUrl('simulator') }}><RotateCcw data-icon="inline-start" />Reset test</Button>
      : <Button variant="secondary" onClick={() => { setTab('setup'); writeUrl('setup') }}>Back to setup</Button>

  return (
    <>
      <div className="mb-5 flex items-start justify-between gap-3 sm:mb-6">
        <div className="min-w-0">
          <h1 className="page-title">AI bookings</h1>
          <p className="mt-1 text-muted-foreground">Choose how customers can book through AI assistants, test a booking and see real requests.</p>
        </div>
        <div className="shrink-0">{primary}</div>
      </div>
      <div className="mb-5 flex gap-4 overflow-x-auto border-b sm:gap-6" role="tablist" aria-label="AI bookings">
        {TABS.map(item => (
          <button key={item.id} role="tab" aria-selected={tab === item.id} onClick={() => { setTab(item.id); writeUrl(item.id) }} className={`shrink-0 pb-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring ${tab === item.id ? 'border-b-2 border-primary font-semibold text-primary' : 'text-muted-foreground'}`}>{item.label}</button>
        ))}
      </div>
      {error && <p role="alert" className="mb-4 text-sm text-destructive">{error}</p>}
      {loading && <p className="text-sm text-muted-foreground">Loading AI bookings…</p>}
      {!loading && tab === 'setup' && state && (
        <div className="space-y-5">
          <div className="grid gap-5 md:grid-cols-2">
            <ConnectionCard
              title="Website AI booking"
              description="A compatible browser assistant can check times and help a customer book on your website."
              enabled={state.settings.website_ai_enabled}
              card={state.website}
              extra={`Booking page: ${state.business.booking_url}`}
              browserNote={!browserSupported ? 'Unsupported in this browser. Customers can still use the ordinary booking form.' : 'This browser can register website booking tools.'}
              installation={state.installation.last_seen_at ? `Last installed on ${state.installation.last_seen_origin || 'a website'}, ${formatWhen(state.installation.last_seen_at)}.` : 'The booking widget has not been seen on a website yet.'}
              onToggle={checked => void mutate({ action: 'update_settings', website_ai_enabled: checked }).then(setState)}
              actions={
                <>
                  <Button variant="secondary" onClick={() => window.open(state.business.booking_url, '_blank', 'noopener,noreferrer')}><ExternalLink />View installation</Button>
                  <Button variant="secondary" disabled={busy === 'verify'} onClick={() => void verifyWebsite()}>Verify website</Button>
                  <Button variant="ghost" onClick={() => { setConnection('webmcp'); void startSim() }}><Play className="size-4" />Simulate booking</Button>
                </>
              }
              technical={
                <>
                  <p>Protocol: WebMCP on the public booking page and host website.</p>
                  <p>Registered tools: {state.website.tools.join(', ') || 'None'}.</p>
                  <p>REST details stay on the same booking engine as the widget.</p>
                </>
              }
            />
            <ConnectionCard
              title="External AI assistants"
              description="A connected assistant can request an appointment without opening your website. Each assistant must be connected. Daymark does not list this business across AI products automatically."
              enabled={state.settings.remote_mcp_enabled}
              card={state.remote}
              extra={state.business.connection_url}
              onToggle={checked => void mutate({ action: 'update_settings', remote_mcp_enabled: checked }).then(setState)}
              actions={
                <>
                  <Button variant="secondary" onClick={() => { void navigator.clipboard.writeText(state.business.connection_url); toast('Connection URL copied') }}><Copy />Copy connection URL</Button>
                  <Button variant="secondary" disabled={busy === 'verify'} onClick={() => void mutate({ action: 'verify', channel: 'remote_mcp' }).then(payload => { setState(payload); toast(payload.remote?.status === 'Verified' ? 'External assistant connection verified.' : payload.remote?.check?.failure ?? 'Verification did not complete.') })}>Verify connection</Button>
                  <Button variant="ghost" onClick={() => { setConnection('remote_mcp'); void startSim() }}><Play className="size-4" />Simulate booking</Button>
                </>
              }
              technical={
                <>
                  <p>Protocol: Remote MCP over Streamable HTTP.</p>
                  <p>Registered tools: {state.remote.tools.join(', ') || 'None'}.</p>
                  <p>Guest assistants can use public booking tools. Optional tokens can be issued and revoked below.</p>
                </>
              }
            />
          </div>
          <section className="panel p-4 sm:p-6">
            <h2 className="panel-title">Services customers can book</h2>
            <p className="mt-1 text-sm text-muted-foreground">Both connections use the same availability and customer approval rules. Turning a service or channel off is enforced on the server, including for previously issued links.</p>
            <div className="mt-4 space-y-3">
              {state.services.map(service => (
                <div key={service.id} className="grid gap-3 rounded-xl border p-3 sm:grid-cols-[1fr_auto_auto] sm:items-center">
                  <div><p className="font-medium">{service.name}</p><p className="text-sm text-muted-foreground">{service.duration_minutes} minutes</p></div>
                  <label className="flex items-center gap-2 text-sm">Website AI <Switch checked={service.website_ai} onCheckedChange={checked => void mutate({ action: 'update_settings', services: state.services.map(item => item.id === service.id ? { ...item, website_ai: checked } : item) }).then(setState)} /></label>
                  <label className="flex items-center gap-2 text-sm">External assistants <Switch checked={service.remote_mcp} onCheckedChange={checked => void mutate({ action: 'update_settings', services: state.services.map(item => item.id === service.id ? { ...item, remote_mcp: checked } : item) }).then(setState)} /></label>
                </div>
              ))}
            </div>
            <label className="mt-4 flex items-center gap-2 text-sm">Allow an explicit enquiry when no times are available <Switch checked={state.settings.enquiry_enabled} onCheckedChange={checked => void mutate({ action: 'update_settings', enquiry_enabled: checked }).then(setState)} /></label>
          </section>
          <section className="panel p-4 sm:p-6">
            <h2 className="panel-title">Connect an external assistant</h2>
            <p className="mt-1 text-sm text-muted-foreground">Copy the HTTPS connection URL into the assistant. You can also issue a token for that assistant and revoke it later. Tokens are shown once.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => void mutate({ action: 'create_client', name: 'External assistant' }).then(payload => { setIssuedToken(payload.token); setState(payload.state); toast('Assistant token created. Copy it now.') })}>Create assistant token</Button>
            </div>
            {issuedToken && <p className="mt-3 break-all rounded-xl bg-muted px-3 py-2 text-sm">Token: {issuedToken}</p>}
            <div className="mt-4 space-y-2">
              {state.clients.length === 0 && <p className="text-sm text-muted-foreground">No assistant tokens yet. Guest connections can still use the public URL while External AI assistants is enabled.</p>}
              {state.clients.map(client => (
                <div key={client.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-sm">
                  <span>{client.name} · {client.revoked_at ? 'Revoked' : 'Active'}</span>
                  {!client.revoked_at && <Button size="sm" variant="secondary" onClick={() => void mutate({ action: 'revoke_client', clientId: client.id }).then(setState)}>Revoke</Button>}
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
      {tab === 'simulator' && (
        <SimulatorPanel
          state={state}
          connection={connection}
          setConnection={setConnection}
          serviceId={serviceId}
          setServiceId={setServiceId}
          scenario={scenario}
          setScenario={setScenario}
          sim={sim}
          setSim={setSim}
          onStart={() => void startSim()}
          onOpenActivity={journeyId => {
            setActivityView('test')
            setTab('activity')
            setFocusJourneyId(journeyId)
            writeUrl('activity', { activity: 'test', id: journeyId })
            void loadActivity('test', 1)
          }}
          workspaceName={workspace.name}
          mutate={mutate}
        />
      )}
      {tab === 'activity' && (
        <section className="panel overflow-hidden">
          <div className="flex flex-wrap gap-2 border-b p-4">
            <Button variant={activityView === 'live' ? 'default' : 'secondary'} onClick={() => { setActivityView('live'); setPage(1) }}>Live requests</Button>
            <Button variant={activityView === 'test' ? 'default' : 'secondary'} onClick={() => { setActivityView('test'); setPage(1) }}>Test runs</Button>
          </div>
          <div className="grid gap-3 border-b p-4 sm:flex sm:flex-wrap sm:items-center">
            <span className="text-sm text-muted-foreground">Last 7 days</span>
            <Select value={connectionFilter} onValueChange={value => value && setConnectionFilter(value)}><SelectTrigger className="h-10 w-full sm:w-[180px]"><SelectValue>{connectionFilter === 'webmcp' ? 'Website AI booking' : connectionFilter === 'remote_mcp' ? 'External AI assistants' : 'All connections'}</SelectValue></SelectTrigger><SelectContent><SelectItem value="all">All connections</SelectItem><SelectItem value="webmcp">Website AI booking</SelectItem><SelectItem value="remote_mcp">External AI assistants</SelectItem></SelectContent></Select>
            <Select value={statusFilter} onValueChange={value => value && setStatusFilter(value)}><SelectTrigger className="h-10 w-full sm:w-[160px]"><SelectValue>{statusFilter === 'confirmed' ? 'Confirmed' : statusFilter === 'approval_requested' ? 'Waiting for approval' : statusFilter === 'declined' ? 'Declined' : 'All statuses'}</SelectValue></SelectTrigger><SelectContent><SelectItem value="all">All statuses</SelectItem><SelectItem value="confirmed">Confirmed</SelectItem><SelectItem value="approval_requested">Waiting for approval</SelectItem><SelectItem value="declined">Declined</SelectItem></SelectContent></Select>
            <Select value={serviceFilter} onValueChange={value => value && setServiceFilter(value)}><SelectTrigger className="h-10 w-full sm:w-[180px]"><SelectValue>{serviceFilter === 'all' ? 'All services' : serviceFilter}</SelectValue></SelectTrigger><SelectContent><SelectItem value="all">All services</SelectItem>{(state?.services ?? []).map(service => <SelectItem key={service.id} value={service.name}>{service.name}</SelectItem>)}</SelectContent></Select>
            <div className="relative min-w-0 flex-1 sm:ml-auto sm:max-w-xs"><Search className="absolute left-3 top-3 size-4 text-muted-foreground" /><Input className="pl-9" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search requests…" aria-label="Search requests" /></div>
          </div>
          {activityLoading && <p className="px-4 py-6 text-sm text-muted-foreground sm:px-6">Loading activity…</p>}
          {!activityLoading && activity.rows.length === 0 && (
            <div className="px-4 py-10 text-center sm:px-6">
              <p className="font-medium">{activityView === 'live' ? 'No live requests yet' : 'No test runs yet'}</p>
              <p className="mt-1 text-sm text-muted-foreground">{activityView === 'live' ? 'When a customer books through an assistant, the request will appear here.' : 'Run a simulation to create an isolated test history.'}</p>
              {activityView === 'live' && <Button className="mt-4" variant="secondary" onClick={() => { setTab('setup'); writeUrl('setup') }}>Go to setup</Button>}
            </div>
          )}
          {!activityLoading && activity.rows.map(row => (
            <div key={row.id} className="border-t">
              <button className="grid w-full gap-1 px-4 py-4 text-left text-sm sm:grid-cols-[1.2fr_1fr_1fr_.8fr] sm:items-center sm:px-6" onClick={() => {
                const next = openRow === row.id ? null : row.id
                setOpenRow(next)
                setFocusJourneyId(next)
                if (next) void api(`/api/app/ai-bookings?workspaceId=${workspace.id}&view=activity&environment=${activityView}&journeyId=${row.id}`).then(payload => setTimeline(payload.events ?? []))
              }}>
                <span>{formatWhen(row.created_at)}</span>
                <span>{row.connection}</span>
                <span>{row.service}{row.customer ? ` · ${row.customer}` : ''}</span>
                <span>{row.outcome}{row.booking_reference ? ` · ${row.booking_reference}` : ''}</span>
              </button>
              {openRow === row.id && (
                <ol className="space-y-2 bg-[#F7F9F8] px-4 py-4 text-sm sm:px-6">
                  {timeline.map((event, index) => <li key={`${event.at}-${index}`}><span className="text-muted-foreground">{formatWhen(event.at)}</span> · {event.detail}</li>)}
                  {row.booking_id && <li><button className="font-semibold text-primary" onClick={() => {
                    const booking = workspace.bookings.find(item => item.id === row.booking_id)
                    if (booking) onOpenBooking(booking)
                  }}>Open booking</button></li>}
                </ol>
              )}
            </div>
          ))}
          {activity.total > 20 && (
            <div className="flex justify-between border-t px-4 py-3 text-sm">
              <Button variant="secondary" disabled={page <= 1} onClick={() => setPage(current => current - 1)}>Previous</Button>
              <Button variant="secondary" disabled={page * 20 >= activity.total} onClick={() => setPage(current => current + 1)}>Next</Button>
            </div>
          )}
        </section>
      )}
    </>
  )
}

function ConnectionCard({ title, description, enabled, card, extra, browserNote, installation, onToggle, actions, technical }: {
  title: string
  description: string
  enabled: boolean
  card: ChannelCard
  extra: string
  browserNote?: string
  installation?: string
  onToggle: (checked: boolean) => void
  actions: React.ReactNode
  technical: React.ReactNode
}) {
  return (
    <section className="panel p-4 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-lg font-semibold">{title}</h2>
        <span className={`rounded-full px-2.5 py-1 text-xs ${statusTone(card.status)}`}>{card.status}</span>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">{description}</p>
      <div className="mt-4 flex items-center justify-between gap-3">
        <span className="text-sm">{enabled ? 'Enabled' : 'Off'}</span>
        <Switch checked={enabled} onCheckedChange={onToggle} aria-label={`${title} enabled`} />
      </div>
      <p className="mt-3 break-all text-sm">{extra}</p>
      <p className="mt-2 text-sm text-muted-foreground">{card.tool_count} tools available</p>
      {browserNote && <p className="mt-2 text-sm text-muted-foreground">{browserNote}</p>}
      {installation && <p className="mt-2 text-sm text-muted-foreground">{installation}</p>}
      <p className="mt-2 text-sm text-muted-foreground">Last check: {formatWhen(card.check?.checked_at)}</p>
      {card.check?.passed?.length ? <p className="mt-1 text-sm">Passed: {card.check.passed.join('; ')}</p> : null}
      {card.check?.failure && <p className="mt-1 text-sm text-destructive">{card.check.failure}</p>}
      {card.check?.next_action && <p className="mt-1 text-sm">Next: {card.check.next_action}</p>}
      <p className="mt-2 text-sm text-muted-foreground">Last confirmed booking: {card.last_booking ? `${card.last_booking.public_reference} · ${formatWhen(card.last_booking.confirmed_at)}` : 'None yet'}</p>
      <div className="mt-4 flex flex-wrap gap-2">{actions}</div>
      <details className="mt-5 rounded-xl border p-4"><summary className="cursor-pointer font-medium">Technical details</summary><div className="mt-2 space-y-1 text-sm text-muted-foreground">{technical}</div></details>
    </section>
  )
}

function SimulatorPanel({ state, connection, setConnection, serviceId, setServiceId, scenario, setScenario, sim, setSim, onStart, onOpenActivity, workspaceName, mutate }: {
  state: ConnectionState | null
  connection: Connection
  setConnection: (value: Connection) => void
  serviceId: string
  setServiceId: (value: string) => void
  scenario: Scenario
  setScenario: (value: Scenario) => void
  sim: SimState | null
  setSim: React.Dispatch<React.SetStateAction<SimState | null>>
  onStart: () => void
  onOpenActivity: (journeyId: string) => void
  workspaceName: string
  mutate: (body: Record<string, unknown>) => Promise<Record<string, unknown>>
}) {
  const offered = sim ? (sim.offer.slots.length ? sim.offer.slots : sim.offer.alternatives) : []
  const dateLabel = sim ? new Date(`${sim.date}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : ''
  const steps = [
    { title: 'Service found', done: Boolean(sim), detail: sim ? `${sim.service.name} · ${sim.service.duration_minutes} minutes` : 'Choose a connection and start a test.' },
    { title: 'Availability checked', done: Boolean(sim && sim.stage !== 'failed'), detail: sim ? `${offered.length} selectable ${offered.length === 1 ? 'time' : 'times'}` : 'The full requested period is checked.' },
    { title: 'Details collected', done: Boolean(sim && (sim.stage === 'review' || sim.stage === 'confirmed')), detail: sim?.stage === 'details' || sim?.stage === 'review' || sim?.stage === 'confirmed' ? `${sim.name || 'Adult customer'} · contact details` : 'Hidden until this step.' },
    { title: sim?.stage === 'confirmed' ? 'Customer confirmed' : 'Waiting for confirmation', done: sim?.stage === 'confirmed', waiting: sim?.stage === 'review', detail: sim?.stage === 'confirmed' ? `Approved for ${sim.result?.time}` : 'The customer needs to approve the time.' },
    { title: 'Calendar result', done: sim?.stage === 'confirmed' && sim.result?.calendar_result === 'simulated', detail: sim?.result?.calendar_result === 'failed' ? 'Simulated calendar provider failed' : 'Simulated calendar only' },
    { title: 'CRM result', done: sim?.stage === 'confirmed' && sim.result?.crm_result === 'simulated', detail: sim?.result?.crm_result === 'failed' ? 'Simulated CRM provider failed' : 'Simulated CRM only' },
  ]

  return (
    <div className="grid gap-5 xl:grid-cols-[1.75fr_1fr]">
      <section className="panel overflow-hidden">
        <div className="flex flex-col gap-3 border-b px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-2"><h2 className="panel-title">Customer conversation</h2><span className="rounded-full bg-[#F0EDFD] px-2.5 py-1 text-xs text-[#634DA7]">Simulation</span></div>
          <div className="flex flex-wrap gap-2">
            <Select value={connection} onValueChange={value => value && setConnection(value as Connection)}><SelectTrigger className="h-9 w-[180px]"><SelectValue>{connection === 'webmcp' ? 'Website AI booking' : 'External AI assistants'}</SelectValue></SelectTrigger><SelectContent><SelectItem value="webmcp">Website AI booking</SelectItem><SelectItem value="remote_mcp">External AI assistants</SelectItem></SelectContent></Select>
            <Select value={serviceId} onValueChange={value => value && setServiceId(value)}><SelectTrigger className="h-9 w-[180px]"><SelectValue>{state?.services.find(item => item.id === serviceId)?.name ?? 'Service'}</SelectValue></SelectTrigger><SelectContent>{(state?.services ?? []).map(service => <SelectItem key={service.id} value={service.id}>{service.name}</SelectItem>)}</SelectContent></Select>
            <Select value={scenario} onValueChange={value => value && setScenario(value as Scenario)}><SelectTrigger className="h-9 w-[180px]"><SelectValue>{{ normal: 'Normal availability', full_day: 'Full day', slot_taken: 'Slot taken during review', provider_failure: 'Provider failure' }[scenario]}</SelectValue></SelectTrigger><SelectContent><SelectItem value="normal">Normal availability</SelectItem><SelectItem value="full_day">Full day</SelectItem><SelectItem value="slot_taken">Slot taken during review</SelectItem><SelectItem value="provider_failure">Provider failure</SelectItem></SelectContent></Select>
          </div>
        </div>
        <div className="flex min-h-[420px] flex-col gap-5 p-4 sm:min-h-[520px] sm:p-6">
          <p className="text-sm text-muted-foreground">No real bookings, calendar events or CRM records.</p>
          {!sim && <Button className="w-fit" onClick={onStart}>Start test</Button>}
          {sim && (
            <>
              <div className="flex justify-end gap-3"><div className="max-w-[80%] rounded-[14px] rounded-tr-[3px] bg-[#EAF4EF] px-4 py-3">Can I book a {sim.service.name.toLowerCase()} on {dateLabel}{sim.period === 'morning' ? ' morning' : ''}?</div></div>
              <div>
                {sim.offer.kind === 'available' && <p>These times are available on {dateLabel}.</p>}
                {sim.offer.kind === 'period_full' && <p>{sim.period === 'morning' ? 'Morning' : 'That period'} is fully booked. Other times on {dateLabel} are still open.</p>}
                {sim.offer.kind === 'alternatives' && <p>{dateLabel} is fully booked. Would another day work instead?</p>}
                {sim.offer.kind === 'none' && <p>No suitable alternatives exist in the booking window.</p>}
                {sim.error && sim.stage === 'failed' && !sim.offer.alternatives.length && sim.offer.kind !== 'none' && <p className="mt-2 text-sm text-destructive">{sim.error}</p>}
                {offered.length > 0 && sim.stage === 'offer' && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {offered.map(slot => <button key={slot.start} className="h-9 rounded-[9px] border px-3 text-sm" onClick={() => setSim(current => current ? { ...current, selected: slot, stage: 'details' } : current)}>{slot.local_time}</button>)}
                    <button className="h-9 rounded-[9px] border px-3 text-sm" onClick={() => setSim(current => current ? { ...current, period: 'day' } : current)}>Choose another day</button>
                  </div>
                )}
                {sim.stage === 'offer' && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button variant="secondary" onClick={() => void mutate({ action: 'simulate_availability', journeyId: sim.journeyId, date: sim.date, period: 'day' }).then(payload => setSim(current => current ? { ...current, period: 'day', offer: payload.offer as Offer, stage: 'offer' } : current))}>Check the full day</Button>
                    <Input type="date" className="w-[180px]" value={sim.date} onChange={event => void mutate({ action: 'simulate_availability', journeyId: sim.journeyId, date: event.target.value, period: sim.period }).then(payload => setSim(current => current ? { ...current, date: String(payload.date), offer: payload.offer as Offer } : current))} />
                  </div>
                )}
                {sim.offer.kind === 'none' && sim.enquiry_enabled && <p className="mt-3 text-sm">You can send an enquiry instead. This test will not create a live lead.</p>}
              </div>
              {sim.stage === 'details' && sim.selected && (
                <div className="grid max-w-md gap-3">
                  <p>Please confirm the adult customer’s details for {sim.selected.local_time}.</p>
                  <Input placeholder="Full name" value={sim.name} onChange={event => setSim(current => current ? { ...current, name: event.target.value } : current)} />
                  <Input placeholder="Email" value={sim.email} onChange={event => setSim(current => current ? { ...current, email: event.target.value } : current)} />
                  <Input placeholder="Phone" value={sim.phone} onChange={event => setSim(current => current ? { ...current, phone: event.target.value } : current)} />
                  <div className="flex gap-2"><Button onClick={() => setSim(current => current ? { ...current, stage: 'review' } : current)}>Continue to review</Button><Button variant="secondary" onClick={() => setSim(current => current ? { ...current, stage: 'offer', selected: undefined } : current)}>Change time</Button></div>
                </div>
              )}
              {sim.stage === 'review' && sim.selected && (
                <div className="w-full max-w-[510px] rounded-xl border border-[#DCE7E1] p-4">
                  <p className="font-semibold">{sim.service.name} at {workspaceName}</p>
                  <p className="text-sm text-muted-foreground">{sim.selected.local_date} · {sim.selected.local_time} · {sim.timezone} · {sim.service.duration_minutes} minutes</p>
                  <p className="mt-2 text-sm">This test will share the adult’s name, email and phone with the simulated booking only.</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button onClick={() => void mutate({ action: 'simulate_confirm', journeyId: sim.journeyId, start: sim.selected?.start, name: sim.name, email: sim.email, phone: sim.phone }).then(payload => setSim(current => current ? { ...current, stage: 'confirmed', result: payload as SimState['result'] } : current)).catch(caught => setSim(current => current ? { ...current, stage: 'offer', error: caught instanceof Error ? caught.message : 'That time is no longer available' } : current))}><Check data-icon="inline-start" />Confirm test booking</Button>
                    <Button variant="secondary" onClick={() => setSim(current => current ? { ...current, stage: 'offer' } : current)}>Change time</Button>
                    <Button variant="ghost" onClick={() => setSim(null)}>Cancel</Button>
                  </div>
                  {sim.error && <p className="mt-2 text-sm text-destructive">{sim.error}</p>}
                </div>
              )}
              {sim.stage === 'confirmed' && sim.result && (
                <div className="rounded-xl border p-4">
                  <p className="font-semibold">Test booking confirmed</p>
                  <p className="mt-1 text-sm text-muted-foreground">{sim.result.date} · {sim.result.time} · {sim.result.timezone}</p>
                  <p className="mt-2 text-sm">Calendar: {sim.result.calendar_result}. CRM: {sim.result.crm_result}.</p>
                  <div className="mt-4 flex gap-2"><Button variant="secondary" onClick={() => onOpenActivity(sim.journeyId)}>View test activity</Button><Button variant="ghost" onClick={onStart}>Run again</Button></div>
                </div>
              )}
            </>
          )}
        </div>
      </section>
      <section className="panel overflow-hidden">
        <div className="flex min-h-[66px] items-center justify-between gap-3 border-b px-4 py-3 sm:px-6"><h2 className="panel-title">Booking steps</h2><span className="rounded-full bg-[#F0EDFD] px-2.5 py-1 text-xs text-[#634DA7]">Simulation</span></div>
        <ol className="p-4 sm:p-6">
          {steps.map((step, index) => (
            <li key={step.title} className="relative flex gap-3 pb-6 last:pb-0">
              <span className={`relative z-10 flex size-[26px] items-center justify-center rounded-full ${step.done ? 'bg-[#DEF4E9] text-primary' : step.waiting ? 'bg-[#FFF3DB] text-[#975F13]' : 'border border-border bg-[#F7F9F8] text-muted-foreground'}`}>{step.done ? <Check className="size-3.5" /> : step.waiting ? <Clock3 className="size-3.5" /> : index + 1}</span>
              {index < steps.length - 1 && <span className="absolute left-[12px] top-7 h-[calc(100%-12px)] border-l border-dashed border-[#D3DDD8]" />}
              <div><p className={`font-medium ${step.waiting ? 'text-[#8D580E]' : ''}`}>{step.title}</p><p className="text-sm text-muted-foreground">{step.detail}</p></div>
            </li>
          ))}
        </ol>
        <p className="border-t px-6 py-4 text-sm text-muted-foreground">This test uses isolated history. Live bookings, calendars and contacts stay unchanged.</p>
      </section>
    </div>
  )
}
