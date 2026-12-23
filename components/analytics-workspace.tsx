'use client'

import * as React from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Bar, BarChart, CartesianGrid, Tooltip, XAxis, YAxis } from 'recharts'
import { Button } from '@/components/ui/button'
import { ChartContainer } from '@/components/ui/chart'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useDaymark } from '@/lib/daymark-store'

const tabs = [
  ['overview', 'Overview'],
  ['traffic', 'Traffic'],
  ['agents', 'AI agents'],
  ['funnel', 'Funnel'],
  ['bookings', 'Bookings & leads'],
  ['sync', 'Sync & health'],
] as const

const rangeLabels: Record<string, string> = {
  today: 'Today',
  '7': 'Last 7 days',
  '14': 'Last 14 days',
  '30': 'Last 30 days',
  '90': 'Last 90 days',
}

type Report = Record<string, number | number[]>

function share(part: number, whole: number) {
  if (!whole) return '—'
  return `${part} of ${whole} (${Math.round((part / whole) * 1000) / 10}%)`
}

function delta(current: number, previous: number) {
  if (!previous && !current) return 'No previous period'
  if (!previous) return 'No previous period to compare'
  const change = Math.round(((current - previous) / previous) * 1000) / 10
  return `${change > 0 ? '+' : ''}${change}% vs previous period`
}

function Metric({ label, value, hint, previous }: { label: string; value: string; hint?: string; previous?: string }) {
  return (
    <div className="panel p-4">
      <p className="text-sm text-muted-foreground" title={hint}>{label}</p>
      <p className="num mt-1 text-[28px] font-bold tracking-[-1px]">{value}</p>
      {previous && <p className="mt-1 text-xs text-muted-foreground">{previous}</p>}
    </div>
  )
}

export function AnalyticsWorkspace() {
  const { workspace, live } = useDaymark()
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const tab = tabs.some(([id]) => id === params.get('tab')) ? params.get('tab')! : 'overview'
  const range = params.get('range') || '30'
  const diagnostics = params.get('diagnostics') === '1'
  const [payload, setPayload] = React.useState<{ current: Report; previous: Report; installation: { coverage: string; lastEventAt: string | null; lastWidgetAt: string | null; lastHostAt: string | null; observedDomains: string[]; publicId: string; rejectedBatches: number; droppedEvents: number }; updatedAt: string; timezone: string } | null>(null)
  const [error, setError] = React.useState('')
  const [loading, setLoading] = React.useState(false)

  React.useEffect(() => {
    if (!live) return
    setLoading(true)
    const query = new URLSearchParams({ workspaceId: workspace.id, range, environment: diagnostics ? 'test' : 'live' })
    void fetch(`/api/app/analytics?${query}`).then(async response => {
      const body = await response.json().catch(() => null)
      if (!response.ok) { setError(body?.error?.message ?? 'Could not load analytics.'); return }
      setPayload(body)
      setError('')
    }).catch(() => setError('Could not load analytics.')).finally(() => setLoading(false))
  }, [diagnostics, live, range, workspace.id])

  const setFilter = (nextRange: string, nextTab = tab, nextDiagnostics = diagnostics) => {
    const query = new URLSearchParams(params.toString())
    query.set('tab', nextTab)
    query.set('range', nextRange)
    if (nextDiagnostics) query.set('diagnostics', '1')
    else query.delete('diagnostics')
    router.replace(`${pathname}?${query}`)
  }

  if (!live) {
    return <section className="panel p-6"><h1 className="page-title">Analytics</h1><p className="mt-2 text-sm text-muted-foreground">Analytics is available for a live workspace. This demo does not invent visitor or booking numbers.</p></section>
  }

  const current = payload?.current ?? {}
  const previous = payload?.previous ?? {}
  const funnel = Array.isArray(current.website_funnel) ? current.website_funnel : []
  const agentFunnel = Array.isArray(current.agent_funnel) ? current.agent_funnel : []
  const steps = ['Sessions', 'Widget opened', 'Service', 'Availability', 'Slot', 'Review', 'Approved', 'Confirmed']
  const agentSteps = ['Journeys', 'Availability', 'Approval requested', 'Approved', 'Confirmed']
  const empty = payload && Number(current.sessions ?? 0) === 0 && Number(current.confirmed_bookings ?? 0) === 0 && Number(current.agent_journeys ?? 0) === 0

  return (
    <>
      <div className="mb-5 flex flex-col gap-3 md:flex-row md:flex-wrap md:items-end md:justify-between">
        <div className="min-w-0">
          <h1 className="page-title">Analytics</h1>
          <p className="mt-1 text-muted-foreground">Measured traffic and bookings. Last updated {payload?.updatedAt ? new Date(payload.updatedAt).toLocaleString('en-GB') : '—'}</p>
        </div>
        <div className="flex w-full flex-wrap gap-2 md:w-auto">
          <Select value={range} onValueChange={value => value && setFilter(value)} itemToStringLabel={value => rangeLabels[value] ?? value}>
            <SelectTrigger className="h-10 w-[160px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="today">Today</SelectItem>
              <SelectItem value="7">Last 7 days</SelectItem>
              <SelectItem value="14">Last 14 days</SelectItem>
              <SelectItem value="30">Last 30 days</SelectItem>
              <SelectItem value="90">Last 90 days</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="secondary" onClick={() => setFilter(range, tab, !diagnostics)}>{diagnostics ? 'Show live data' : 'Diagnostics'}</Button>
        </div>
      </div>
      <div className="mb-5 flex gap-4 overflow-x-auto border-b">
        {tabs.map(([id, label]) => <button key={id} onClick={() => setFilter(range, id)} className={`shrink-0 pb-3 text-sm ${tab === id ? 'border-b-2 border-primary font-semibold text-primary' : 'text-muted-foreground'}`}>{label}</button>)}
      </div>
      {error && <p role="alert" className="mb-4 text-sm text-destructive">{error}</p>}
      {loading && <p className="mb-4 text-sm text-muted-foreground">Loading report…</p>}
      <p className="mb-4 text-sm text-muted-foreground">Coverage: {payload?.installation.coverage ?? 'Not installed'}. {payload?.installation.coverage === 'Not installed' ? 'Add the site script to measure visitors. Widget opens are not website visitors.' : `Installation ${payload?.installation.publicId ?? ''}. Times use ${payload?.timezone ?? workspace.profile.timezone}.`} {diagnostics ? 'Diagnostics shows isolated test events only.' : ''}</p>
      {empty && <section className="panel mb-4 p-5"><p className="font-medium">No measured activity in this period</p><p className="mt-1 text-sm text-muted-foreground">Cards stay at zero until a consented visit, agent journey or confirmed booking is recorded. Missing tracking is not shown as a conversion.</p></section>}
      {tab === 'overview' && (
        <div className="grid gap-4 md:grid-cols-3">
          <Metric label="Measured visitors" value={String(current.visitors ?? 0)} hint="Distinct visitor IDs in the selected period." previous={delta(Number(current.visitors ?? 0), Number(previous.visitors ?? 0))} />
          <Metric label="Sessions" value={String(current.sessions ?? 0)} previous={delta(Number(current.sessions ?? 0), Number(previous.sessions ?? 0))} />
          <Metric label="Confirmed bookings" value={String(current.confirmed_bookings ?? 0)} previous={delta(Number(current.confirmed_bookings ?? 0), Number(previous.confirmed_bookings ?? 0))} />
          <Metric label="AI bookings" value={share(Number(current.ai_bookings ?? 0), Number(current.confirmed_bookings ?? 0))} hint="AI-channel confirmed bookings divided by all confirmed bookings." />
          <Metric label="New leads" value={String(current.new_leads ?? 0)} />
          <Metric label="Lead conversion" value={share(Number(current.converted_leads ?? 0), Number(current.new_leads ?? 0))} />
        </div>
      )}
      {tab === 'traffic' && (
        <div className="grid gap-4 md:grid-cols-2">
          <Metric label="Page views" value={String(current.page_views ?? 0)} />
          <Metric label="AI-referred visitors" value={share(Number(current.ai_referred_visitors ?? 0), Number(current.visitors ?? 0))} />
          <Metric label="AI-referred sessions" value={share(Number(current.ai_referred_sessions ?? 0), Number(current.sessions ?? 0))} />
          <Metric label="AI referral conversion" value={share(Number(current.ai_referral_converted_sessions ?? 0), Number(current.ai_referred_sessions ?? 0))} />
        </div>
      )}
      {tab === 'agents' && (
        <div className="grid gap-4 md:grid-cols-3">
          <Metric label="Agent journeys" value={String(current.agent_journeys ?? 0)} hint="Tool calls are not visitors." />
          <Metric label="Identifiable clients" value={String(current.agent_clients ?? 0)} />
          <Metric label="Tool calls" value={String(current.agent_calls ?? 0)} />
          <Metric label="Agent conversion" value={share(Number(current.agent_confirmed ?? 0), Number(current.agent_journeys ?? 0))} />
          <Metric label="Crawler requests" value={String(current.crawler_requests ?? 0)} hint="Excluded from website and agent funnels." />
        </div>
      )}
      {tab === 'funnel' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="panel p-5">
            <h2 className="panel-title">Website</h2>
            <ChartContainer className="mt-4 h-[240px] w-full" config={{ count: { label: 'Sessions', color: '#0A8166' } }}>
              <BarChart data={steps.map((name, index) => ({ name, count: Number(funnel[index] ?? 0) }))}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="name" hide />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" fill="#0A8166" />
              </BarChart>
            </ChartContainer>
            <table className="mt-4 w-full text-sm"><caption className="sr-only">Website funnel counts</caption><tbody>{steps.map((name, index) => <tr key={name}><td>{name}</td><td className="text-right">{Number(funnel[index] ?? 0)}</td></tr>)}</tbody></table>
          </section>
          <section className="panel p-5">
            <h2 className="panel-title">AI agent</h2>
            <table className="mt-4 w-full text-sm"><caption className="sr-only">Agent funnel counts</caption><tbody>{agentSteps.map((name, index) => <tr key={name}><td>{name}</td><td className="text-right">{Number(agentFunnel[index] ?? 0)}</td></tr>)}</tbody></table>
          </section>
        </div>
      )}
      {tab === 'bookings' && (
        <div className="grid gap-4 md:grid-cols-3">
          <Metric label="Website" value={String(current.website_bookings ?? 0)} />
          <Metric label="AI agent" value={String(current.ai_bookings ?? 0)} />
          <Metric label="Manual" value={String(current.manual_bookings ?? 0)} />
          <Metric label="Unknown" value={String(current.unknown_bookings ?? 0)} />
          <Metric label="AI-influenced bookings" value={String(current.ai_influenced_bookings ?? 0)} hint="Distinct union of AI-referred bookings and AI-channel bookings." />
          <Metric label="Site-to-booking conversion" value={share(Number(current.linked_sessions ?? 0), Number(current.sessions ?? 0))} />
        </div>
      )}
      {tab === 'sync' && (
        <section className="panel p-5">
          <h2 className="panel-title">Tracking health</h2>
          <p className="mt-2 text-sm text-muted-foreground">Last accepted event: {payload?.installation.lastEventAt ? new Date(payload.installation.lastEventAt).toLocaleString('en-GB') : 'No recent data'}</p>
          <p className="mt-1 text-sm text-muted-foreground">Last host page: {payload?.installation.lastHostAt ? new Date(payload.installation.lastHostAt).toLocaleString('en-GB') : 'Not detected'}</p>
          <p className="mt-1 text-sm text-muted-foreground">Last widget event: {payload?.installation.lastWidgetAt ? new Date(payload.installation.lastWidgetAt).toLocaleString('en-GB') : 'Not detected'}</p>
          <p className="mt-1 text-sm text-muted-foreground">Observed domains: {(payload?.installation.observedDomains ?? []).join(', ') || 'None yet'}</p>
          <p className="mt-1 text-sm text-muted-foreground">Rejected batches: {payload?.installation.rejectedBatches ?? 0}. Dropped events: {payload?.installation.droppedEvents ?? 0}.</p>
          <p className="mt-3 text-sm text-muted-foreground">Add <code>?daymark_debug=1</code> on a test page to keep those events out of live counters, then open Diagnostics here.</p>
          <Button className="mt-4" variant="secondary" onClick={() => {
            const link = document.createElement('a')
            link.href = `/api/app/analytics?workspaceId=${workspace.id}&range=${range}&environment=${diagnostics ? 'test' : 'live'}&export=csv`
            link.download = 'daymark-analytics.csv'
            link.click()
          }}>Export CSV</Button>
        </section>
      )}
    </>
  )
}
