'use client'

import * as React from 'react'
import Link from 'next/link'
import { DaymarkMark } from '@/components/brand'
import { BookingView, type BookingService, type BookingSlot, type PreviewStage } from '@/components/booking-view'
import { WebMcpBridge } from '@/components/webmcp-bridge'
import { defaultWidgetConfig, normalizeWidgetConfig, type WidgetConfig } from '@/lib/widget-config'

type HostAnalytics = {
  consent: 'granted' | 'denied' | 'unknown'
  sessionId: string | null
  visitorId: string | null
  installationId: string
  environment: 'live' | 'test'
}

export default function LiveBookingWidget({ slug, embed = false, preview = false, previewConfig, stage }: { slug: string; embed?: boolean; preview?: boolean; previewConfig?: WidgetConfig; stage?: PreviewStage }) {
  const [loading, setLoading] = React.useState(true)
  const [missing, setMissing] = React.useState(false)
  const [loadError, setLoadError] = React.useState('')
  const [business, setBusiness] = React.useState<{ name: string; timezone: string; time_format?: '24 hours' | '12 hours'; location: string; kind?: string; logo_url?: string | null } | null>(null)
  const [config, setConfig] = React.useState<WidgetConfig>(defaultWidgetConfig())
  const [services, setServices] = React.useState<BookingService[]>([])
  const [installationId, setInstallationId] = React.useState('')
  const analytics = React.useRef<HostAnalytics>({ consent: 'unknown', sessionId: null, visitorId: null, installationId: '', environment: 'live' })

  React.useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (!event.data || event.data.source !== 'daymark-host' || event.data.type !== 'analytics') return
      analytics.current = {
        consent: event.data.consent === 'granted' || event.data.consent === 'denied' ? event.data.consent : 'unknown',
        sessionId: typeof event.data.session_id === 'string' ? event.data.session_id : null,
        visitorId: typeof event.data.visitor_id === 'string' ? event.data.visitor_id : null,
        installationId: typeof event.data.installation_id === 'string' ? event.data.installation_id : analytics.current.installationId,
        environment: event.data.environment === 'test' ? 'test' : 'live',
      }
      if (analytics.current.sessionId) sessionStorage.setItem('daymark.analytics.session', analytics.current.sessionId)
    }
    window.addEventListener('message', onMessage)
    if (embed) window.parent.postMessage({ source: 'daymark', type: 'ready' }, '*')
    return () => window.removeEventListener('message', onMessage)
  }, [embed])

  React.useEffect(() => {
    void (async () => {
      const response = await fetch(`/api/v1/businesses/${slug}/services`, { headers: { 'x-daymark-transport': 'widget' } })
      const payload = await response.json().catch(() => null)
      if (response.status === 404) { setMissing(true); setLoading(false); return }
      if (!response.ok || !payload) {
        setLoadError(payload?.error?.message ?? 'The booking page could not be loaded. Try again shortly.')
        setLoading(false)
        return
      }
      setBusiness(payload.business)
      setConfig(normalizeWidgetConfig(payload.widget?.config ?? payload.widget, payload.widget))
      setInstallationId(payload.widget?.installation_id ?? '')
      analytics.current.installationId = payload.widget?.installation_id ?? ''
      if (!analytics.current.sessionId) analytics.current.sessionId = sessionStorage.getItem('daymark.analytics.session')
      setServices((payload.services ?? []).map((service: { id: string; name: string; duration_minutes: number; description: string; location: string; meeting_type: string; colour: string }) => ({
        id: service.id,
        name: service.name,
        duration: service.duration_minutes,
        description: service.description,
        location: service.location,
        meetingType: service.meeting_type,
        colour: service.colour,
      })))
      setLoading(false)
    })()
  }, [slug])

  const track = React.useCallback((name: string, serviceId?: string) => {
    if (preview) return
    const current = analytics.current
    const installation = current.installationId || installationId
    if (!installation) return
    if (current.consent === 'denied') return
    if (embed && current.consent !== 'granted') return
    const session = current.sessionId || sessionStorage.getItem('daymark.analytics.session') || crypto.randomUUID()
    current.sessionId = session
    sessionStorage.setItem('daymark.analytics.session', session)
    if (!embed && !current.visitorId) {
      const stored = localStorage.getItem(`daymark.visitor.${installation}`)
      current.visitorId = stored || crypto.randomUUID()
      localStorage.setItem(`daymark.visitor.${installation}`, current.visitorId)
    }
    void fetch('/api/analytics/collect', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        installation_id: installation,
        consent: 'granted',
        host_page: false,
        environment: current.environment,
        events: [{
          event_id: `${session}:${name}:${crypto.randomUUID()}`.slice(0, 200),
          name,
          event_time: new Date().toISOString(),
          session_id: session,
          visitor_id: current.visitorId,
          flow_id: session,
          service_id: serviceId,
          path: window.location.pathname,
          width: window.innerWidth,
        }],
      }),
    }).catch(() => undefined)
  }, [embed, installationId, preview])

  const loadSlots = React.useCallback(async (serviceId: string, from: string, to: string) => {
    const session = analytics.current.sessionId || (typeof window !== 'undefined' ? sessionStorage.getItem('daymark.analytics.session') : null)
    const params = new URLSearchParams({ service_id: serviceId, from, to })
    if (session) params.set('analytics_session_id', session)
    const response = await fetch(`/api/v1/businesses/${slug}/availability?${params}`, { headers: { 'x-daymark-transport': 'widget' } })
    const payload = await response.json().catch(() => null)
    if (!response.ok || !payload) throw new Error(payload?.error?.message ?? 'Could not load availability.')
    return (payload.slots ?? []) as BookingSlot[]
  }, [slug])

  if (loading) return <main className={`flex items-center justify-center text-sm ${preview ? 'min-h-[480px]' : 'min-h-dvh'}`}><p className="text-sm text-muted-foreground">Loading booking page…</p></main>
  if (loadError) {
    return (
      <main className={`flex items-center justify-center bg-background px-4 py-8 sm:px-6 ${preview ? 'min-h-[480px]' : 'min-h-dvh'}`}>
        <div className="max-w-md rounded-[18px] border border-border bg-white p-5 text-center sm:p-8">
          <DaymarkMark className="mx-auto size-10" />
          <h1 className="mt-4 text-2xl font-semibold">The booking page could not be loaded</h1>
          <p className="mt-2 text-sm text-muted-foreground">{loadError}</p>
        </div>
      </main>
    )
  }
  if (missing || !business) {
    return (
      <main className={`flex items-center justify-center bg-background px-4 py-8 sm:px-6 ${preview ? 'min-h-[480px]' : 'min-h-dvh'}`}>
        <div className="max-w-md rounded-[18px] border border-border bg-white p-5 text-center sm:p-8">
          <DaymarkMark className="mx-auto size-10" />
          <h1 className="mt-4 text-2xl font-semibold">This booking page is not available</h1>
          <p className="mt-2 text-sm text-muted-foreground">Check the link, or open the Willow Nursery demo booking page.</p>
          <Link href="/book/willow-nursery" className="mt-5 inline-flex min-h-11 items-center font-semibold text-primary">Open Willow Nursery booking</Link>
        </div>
      </main>
    )
  }

  return (
    <>
      {!preview && <WebMcpBridge slug={slug} />}
      <BookingView
        business={{ name: business.name, timezone: business.timezone, timeFormat: business.time_format === '12 hours' ? '12 hours' : '24 hours', location: business.location, kind: business.kind === 'nursery' ? 'nursery' : 'studio', logoUrl: business.logo_url }}
        config={previewConfig ?? config}
        services={services}
        embed={embed}
        preview={preview}
        stage={stage}
        loadSlots={loadSlots}
        onTrack={track}
        confirmBooking={async input => {
          const sessionResponse = await fetch(`/api/v1/businesses/${slug}/widget-session`, { method: 'POST' })
          const session = await sessionResponse.json().catch(() => null)
          if (!sessionResponse.ok || !session?.session_token) throw new Error(session?.error?.message ?? 'Could not start this booking.')
          const analyticsSession = analytics.current.sessionId || (typeof window !== 'undefined' ? window.sessionStorage.getItem('daymark.analytics.session') : null)
          const preparedResponse = await fetch(`/api/v1/businesses/${slug}/booking-intents`, {
            method: 'POST',
            headers: { 'content-type': 'application/json', 'x-daymark-transport': 'widget', 'x-daymark-widget-session': session.session_token },
            body: JSON.stringify({ service_id: input.service.id, start: input.start, name: input.name, email: input.email, phone: input.phone, answers: input.answers, session_id: crypto.randomUUID(), analytics_session_id: analyticsSession }),
          })
          const prepared = await preparedResponse.json()
          if (!preparedResponse.ok) throw new Error(prepared?.error?.message ?? 'Could not prepare this booking.')
          const confirmedResponse = await fetch(`/api/v1/businesses/${slug}/booking-intents/${prepared.intent_id}/confirm`, {
            method: 'POST',
            headers: { 'content-type': 'application/json', 'idempotency-key': crypto.randomUUID(), 'x-daymark-transport': 'widget', 'x-daymark-widget-session': session.session_token },
            body: JSON.stringify({ approval_token: prepared.approval_token, name: input.name, email: input.email, phone: input.phone, answers: input.answers }),
          })
          const confirmed = await confirmedResponse.json()
          if (!confirmedResponse.ok) throw new Error(confirmed?.error?.message ?? 'Could not confirm this booking.')
          return { id: confirmed.reference, service: input.service.name, date: input.date, time: input.time, duration: input.service.duration, location: input.service.location }
        }}
        sendEnquiry={async input => {
          const response = await fetch(`/api/v1/businesses/${slug}/enquiries`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ ...input, approved: 'true' }),
          })
          if (!response.ok) throw new Error('The enquiry could not be sent.')
        }}
      />
    </>
  )
}
