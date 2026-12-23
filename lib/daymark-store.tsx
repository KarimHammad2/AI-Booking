'use client'

import * as React from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { calendarAdapter, crmAdapter } from '@/lib/adapters'
import { getAvailableTimes, slotIsAvailable } from '@/lib/availability'
import { createEmptyWorkspace, createNorthfieldWorkspace, createWillowWorkspace } from '@/lib/daymark-seed'
import { startSetupGuide } from '@/lib/setup-guide'
import { DEMO_DATE, type AgentLog, type AvailabilitySettings, type Booking, type BookingSource, type BusinessProfile, type DaymarkService, type Lead, type LeadStage, type OwnerProfile, type SyncEvent, type WidgetSettings, type WorkspaceData } from '@/lib/daymark-types'

export type { Booking, BookingSource, DaymarkService, Lead, AvailabilitySettings, WidgetSettings }
export { willowServices as services } from '@/lib/daymark-seed'

type BookingInput = Omit<Booking, 'id' | 'calendarSynced' | 'crmSynced' | 'status' | 'createdAt'> & { createdAt?: string; note?: string }

type Store = {
  owner: OwnerProfile
  updateOwner: (next: OwnerProfile) => Promise<void>
  workspaces: WorkspaceData[]
  workspace: WorkspaceData
  workspaceId: string
  switchWorkspace: (id: string) => void
  addWorkspace: (input: Parameters<typeof createEmptyWorkspace>[0]) => Promise<WorkspaceData>
  bookings: Booking[]
  leads: Lead[]
  serviceList: DaymarkService[]
  availability: AvailabilitySettings
  widgetSettings: WidgetSettings
  saveServices: (items: DaymarkService[]) => Promise<void>
  updateService: (service: DaymarkService) => Promise<void>
  updateAvailability: (next: AvailabilitySettings) => Promise<void>
  updateWidgetSettings: (next: WidgetSettings) => Promise<void>
  updateProfile: (next: BusinessProfile) => Promise<void>
  uploadLogo: (file: File) => Promise<void>
  uploadWidgetImage: (file: File, kind: 'cover' | 'thankYou') => Promise<void>
  removeWidgetImage: (kind: 'cover' | 'thankYou') => Promise<void>
  getAvailableTimes: (date: string, serviceName: string, ignoreBookingId?: string) => string[]
  timesReady: (date: string, serviceName: string, ignoreBookingId?: string) => boolean
  isSlotAvailable: (date: string, serviceName: string, time: string, ignoreBookingId?: string) => boolean
  addBooking: (booking: BookingInput, source?: BookingSource) => Promise<Booking>
  addLead: (lead: Omit<Lead, 'id' | 'created' | 'status' | 'lastActivity' | 'crmSynced'> & { status?: LeadStage; crmSynced?: boolean }) => Promise<Lead>
  updateLead: (id: string, patch: Partial<Lead>) => Promise<void>
  updateLeadStatus: (id: string, status: string) => Promise<void>
  cancelBooking: (id: string) => Promise<void>
  rescheduleBooking: (id: string, date: string, time: string, reason?: string) => Promise<void>
  retryBookingSync: (id: string, step: 'calendar' | 'crm') => Promise<void>
  setSimulateCrmFailure: (value: boolean) => void
  simulateCrmFailure: boolean
  refreshIntegrations: () => Promise<void>
  setIntegrationConnected: (kind: 'calendar' | 'crm', connected: boolean) => void
  testIntegration: (kind: 'calendar' | 'crm') => Promise<string>
  addAgentLog: (entry: Omit<AgentLog, 'id'>) => void
  loading: boolean
  live: boolean
  today: string
  archiveService: (id: string) => Promise<void>
  signOut: () => Promise<void>
}

const StoreContext = React.createContext<Store | null>(null)

function nextId(prefix: string) {
  return `${prefix}-${Date.now().toString().slice(-6)}`
}

function nextBookingId(bookings: Booking[]) {
  const highest = bookings.reduce((max, booking) => {
    const value = Number(booking.id.replace(/\D/g, ''))
    return Number.isFinite(value) ? Math.max(max, value) : max
  }, 1045)
  return `DM-${highest + 1}`
}

function isDemoPath(pathname: string) {
  return pathname === '/book' || pathname === '/book/willow-nursery' || pathname.startsWith('/book/willow-nursery') || pathname.startsWith('/embed/willow-nursery')
}

function londonToday() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(new Date())
}


async function mutate(body: Record<string, unknown>) {
  const response = await fetch('/api/app/mutate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  const payload = await response.json()
  if (!response.ok) throw new Error(payload?.error?.message ?? 'The request could not be completed.')
  return payload
}

export function DaymarkProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const demo = isDemoPath(pathname)
  const [owner, setOwner] = React.useState<OwnerProfile>({ name: 'Nick Williams', email: 'nick@example.com', role: 'Workspace owner', language: 'English (UK)' })
  const [workspaces, setWorkspaces] = React.useState<WorkspaceData[]>(() => demo ? [createWillowWorkspace(), createNorthfieldWorkspace()] : [])
  const [workspaceId, setWorkspaceId] = React.useState(demo ? 'ws-willow' : '')
  const [simulateCrmFailure, setSimulateCrmFailure] = React.useState(false)
  const [loading, setLoading] = React.useState(!demo)
  const [loadError, setLoadError] = React.useState('')
  const [timesCache, setTimesCache] = React.useState<Record<string, string[]>>({})
  const timesInflight = React.useRef(new Set<string>())
  const workspace = workspaces.find(item => item.id === workspaceId) ?? workspaces[0] ?? createEmptyWorkspace({ name: 'Loading', location: '', serviceName: 'Appointment', duration: 30, meetingType: 'In person', daysOpen: [true, true, true, true, true, false, false], openingTime: '09:00', closingTime: '17:00' })

  const refresh = React.useCallback(async (nextId?: string) => {
    const response = await fetch(`/api/app/bootstrap${nextId ? `?workspace=${nextId}` : ''}`)
    if (response.status === 401) {
      setLoading(false)
      router.push('/sign-in')
      return
    }
    const payload = await response.json().catch(() => null)
    if (!response.ok || !payload) {
      setLoadError(payload?.error?.message ?? 'Could not load this workspace.')
      setLoading(false)
      return
    }
    if (payload.needsOnboarding) {
      setWorkspaces([])
      setWorkspaceId('')
      setLoadError('')
      setLoading(false)
      if (!pathname.startsWith('/onboarding')) router.push('/onboarding')
      return
    }
    setOwner(payload.owner)
    setWorkspaces(payload.workspaces)
    setWorkspaceId(payload.workspaceId)
    setTimesCache({})
    timesInflight.current.clear()
    setLoadError('')
    setLoading(false)
  }, [pathname, router])

  React.useEffect(() => {
    if (demo) {
      setWorkspaces([createWillowWorkspace(), createNorthfieldWorkspace()])
      setWorkspaceId('ws-willow')
      setOwner({ name: 'Nick Williams', email: 'nick@example.com', role: 'Workspace owner', language: 'English (UK)' })
      setLoadError('')
      setLoading(false)
      return
    }
    if (pathname.startsWith('/dashboard') || pathname.startsWith('/onboarding')) {
      setLoading(true)
      setLoadError('')
      void refresh()
      return
    }
    setLoading(false)
  }, [demo, pathname, refresh])

  const clearTimes = React.useCallback(() => {
    setTimesCache({})
    timesInflight.current.clear()
  }, [])

  const applyWorkspace = React.useCallback((next: WorkspaceData) => {
    clearTimes()
    setWorkspaces(current => current.some(item => item.id === next.id) ? current.map(item => item.id === next.id ? next : item) : [...current, next])
    setWorkspaceId(next.id)
  }, [clearTimes])

  const patchWorkspace = React.useCallback((updater: (current: WorkspaceData) => WorkspaceData) => {
    setTimesCache({})
    timesInflight.current.clear()
    setWorkspaces(current => current.map(item => item.id === workspaceId ? updater(item) : item))
  }, [workspaceId])

  const findService = React.useCallback((name: string) => workspace.services.find(item => item.name === name), [workspace.services])

  const cacheKey = React.useCallback((date: string, serviceName: string, ignore?: string) => `${workspace.id}:${date}:${serviceName}:${ignore ?? ''}`, [workspace.id])

  const loadTimes = React.useCallback(async (date: string, serviceName: string, ignoreBookingId?: string) => {
    if (demo) return getAvailableTimes({ date, service: findService(serviceName), settings: workspace.availability, bookings: workspace.bookings, ignoreBookingId })
    const key = cacheKey(date, serviceName, ignoreBookingId)
    if (!/^[0-9a-f-]{36}$/i.test(workspace.id)) {
      setTimesCache(current => ({ ...current, [key]: [] }))
      return []
    }
    try {
      const params = new URLSearchParams({ workspaceId: workspace.id, date, service: serviceName })
      if (ignoreBookingId) params.set('ignore', ignoreBookingId)
      const response = await fetch(`/api/app/availability?${params}`)
      const payload = await response.json().catch(() => null)
      if (!response.ok || !payload) {
        setTimesCache(current => ({ ...current, [key]: [] }))
        return []
      }
      const times = Array.isArray(payload.times) ? payload.times as string[] : []
      setTimesCache(current => ({ ...current, [key]: times }))
      return times
    } catch {
      setTimesCache(current => ({ ...current, [key]: [] }))
      return []
    }
  }, [cacheKey, demo, findService, workspace])

  const getTimes = React.useCallback((date: string, serviceName: string, ignoreBookingId?: string) => {
    if (demo) return getAvailableTimes({ date, service: findService(serviceName), settings: workspace.availability, bookings: workspace.bookings, ignoreBookingId })
    const key = cacheKey(date, serviceName, ignoreBookingId)
    if (!(key in timesCache) && !timesInflight.current.has(key)) {
      timesInflight.current.add(key)
      queueMicrotask(() => { void loadTimes(date, serviceName, ignoreBookingId).finally(() => timesInflight.current.delete(key)) })
    }
    return timesCache[key] ?? []
  }, [cacheKey, demo, findService, loadTimes, timesCache, workspace])

  const timesReady = React.useCallback((date: string, serviceName: string, ignoreBookingId?: string) => {
    if (demo) return true
    return cacheKey(date, serviceName, ignoreBookingId) in timesCache
  }, [cacheKey, demo, timesCache])

  const isSlotAvailable = React.useCallback((date: string, serviceName: string, time: string, ignoreBookingId?: string) => {
    if (demo) return slotIsAvailable({ date, service: findService(serviceName), settings: workspace.availability, bookings: workspace.bookings, ignoreBookingId, time })
    return getTimes(date, serviceName, ignoreBookingId).includes(time)
  }, [demo, findService, getTimes, workspace])

  const pushSync = (current: WorkspaceData, event: Omit<SyncEvent, 'id'>): WorkspaceData => ({
    ...current,
    syncHistory: [{ ...event, id: nextId('SY') }, ...current.syncHistory],
  })

  const addBooking = React.useCallback(async (input: BookingInput, source: BookingSource = input.source) => {
    if (!demo) {
      const payload = await mutate({ action: 'create_booking', workspaceId: workspace.id, ...input, source })
      applyWorkspace(payload.workspace)
      const booking = (payload.workspace.bookings as Booking[]).find(item => item.id === payload.bookingId)
      if (!booking) throw new Error('Booking was not returned.')
      return booking
    }
    const existing = workspace.bookings.find(booking => booking.status === 'Confirmed' && booking.date === input.date && booking.time === input.time && booking.service === input.service)
    if (existing) {
      if (existing.email.trim().toLowerCase() === input.email.trim().toLowerCase()) return existing
      throw new Error('That time is no longer available.')
    }
    if (!slotIsAvailable({ date: input.date, service: findService(input.service), settings: workspace.availability, bookings: workspace.bookings, time: input.time })) {
      throw new Error('That time is no longer available.')
    }
    const booking: Booking = {
      ...input,
      id: nextBookingId(workspace.bookings),
      source,
      status: 'Confirmed',
      calendarSynced: false,
      crmSynced: false,
      createdAt: input.createdAt ?? `${DEMO_DATE}T09:00:00`,
    }
    patchWorkspace(current => {
      const email = input.email.trim().toLowerCase()
      const matched = current.leads.find(lead => lead.email.toLowerCase() === email)
      const leads = matched
        ? current.leads.map(lead => lead.email.toLowerCase() === email ? { ...lead, name: input.name, phone: input.phone ?? lead.phone, source, status: 'Booked' as const, service: input.service, lastActivity: 'Today, 09:00' } : lead)
        : [{ id: nextId('LD'), name: input.name, email: input.email, phone: input.phone ?? '', created: DEMO_DATE, lastActivity: 'Today, 09:00', source, status: 'Booked' as const, service: input.service, enquiry: `Booked a ${input.service.toLowerCase()}.`, crmSynced: false }, ...current.leads]
      return { ...current, bookings: [booking, ...current.bookings], leads }
    })
    const calendar = workspace.calendar.connected ? await calendarAdapter.createEvent(booking) : { ok: false, message: 'Google Calendar is disconnected' }
    const crmFail = simulateCrmFailure || Boolean(workspace.crm.failNextCrm)
    const crm = workspace.crm.connected ? await crmAdapter.syncBooking(booking, crmFail) : { ok: false, message: 'GoHighLevel is disconnected' }
    if (crmFail) setSimulateCrmFailure(false)
    patchWorkspace(current => {
      let next: WorkspaceData = {
        ...current,
        bookings: current.bookings.map(item => item.id === booking.id ? { ...item, calendarSynced: calendar.ok, crmSynced: crm.ok } : item),
        leads: current.leads.map(lead => lead.email.toLowerCase() === input.email.trim().toLowerCase() ? { ...lead, crmSynced: crm.ok } : lead),
        calendar: { ...current.calendar, lastSync: calendar.ok ? 'Today at 09:00' : current.calendar.lastSync },
        crm: { ...current.crm, lastSync: crm.ok ? 'Today at 09:00' : current.crm.lastSync, failNextCrm: false },
      }
      next = pushSync(next, { event: `Appointment added · ${booking.name}`, integration: 'Google Calendar', time: '09:00', status: calendar.ok ? 'Synced' : 'Retry needed', bookingId: booking.id })
      next = pushSync(next, { event: `Contact updated · ${booking.name}`, integration: 'GoHighLevel', time: '09:00', status: crm.ok ? 'Synced' : 'Retry needed', bookingId: booking.id })
      return next
    })
    return { ...booking, calendarSynced: calendar.ok, crmSynced: crm.ok }
  }, [applyWorkspace, demo, findService, patchWorkspace, simulateCrmFailure, workspace])

  const addLead = React.useCallback(async (input: Omit<Lead, 'id' | 'created' | 'status' | 'lastActivity' | 'crmSynced'> & { status?: LeadStage; crmSynced?: boolean }) => {
    if (!demo) {
      const payload = await mutate({ action: 'add_lead', workspaceId: workspace.id, ...input })
      applyWorkspace(payload.workspace)
      const lead = (payload.workspace.leads as Lead[]).find(item => item.email.trim().toLowerCase() === input.email.trim().toLowerCase())
      if (!lead) throw new Error('Lead was not returned.')
      return lead
    }
    const existing = workspace.leads.find(lead => lead.email.trim().toLowerCase() === input.email.trim().toLowerCase())
    if (existing) return existing
    const lead: Lead = { ...input, id: nextId('LD'), created: DEMO_DATE, lastActivity: 'Today, 09:00', status: input.status ?? 'New', crmSynced: Boolean(input.crmSynced) }
    patchWorkspace(current => ({ ...current, leads: [lead, ...current.leads] }))
    return lead
  }, [applyWorkspace, demo, patchWorkspace, workspace.leads, workspace.id])

  const value: Store = {
    owner,
    updateOwner: async next => {
      if (!demo) {
        const payload = await mutate({ action: 'save_owner', workspaceId: workspace.id, name: next.name, language: next.language })
        setOwner({ ...next, name: payload.owner.name, language: payload.owner.language })
        return
      }
      setOwner(next)
    },
    workspaces,
    workspace,
    workspaceId: workspace.id,
    switchWorkspace: id => { setWorkspaceId(id); clearTimes(); if (!demo) void refresh(id) },
    addWorkspace: async input => {
      if (!demo) {
        const payload = await mutate({ action: 'create_workspace', ...input })
        applyWorkspace(payload.workspace)
        startSetupGuide(payload.workspace.id)
        return payload.workspace as WorkspaceData
      }
      const created = createEmptyWorkspace(input)
      setWorkspaces(current => [...current, created])
      setWorkspaceId(created.id)
      startSetupGuide(created.id)
      return created
    },
    bookings: workspace.bookings,
    leads: workspace.leads,
    serviceList: workspace.services,
    availability: workspace.availability,
    widgetSettings: workspace.widget,
    saveServices: async items => {
      if (!demo) {
        const payload = await mutate({ action: 'save_services', workspaceId: workspace.id, services: items })
        applyWorkspace(payload.workspace)
      } else patchWorkspace(current => ({ ...current, services: items }))
    },
    updateService: async service => {
      const items = workspace.services.map(item => item.id === service.id ? service : item)
      if (!demo) {
        const payload = await mutate({ action: 'save_services', workspaceId: workspace.id, services: items })
        applyWorkspace(payload.workspace)
      } else patchWorkspace(current => ({ ...current, services: items }))
    },
    updateAvailability: async next => {
      if (!demo) {
        const payload = await mutate({ action: 'save_availability', workspaceId: workspace.id, availability: next })
        applyWorkspace(payload.workspace)
      } else patchWorkspace(current => ({ ...current, availability: next }))
    },
    updateWidgetSettings: async next => {
      if (!demo) {
        const payload = await mutate({ action: 'save_widget', workspaceId: workspace.id, widget: next })
        applyWorkspace(payload.workspace)
      } else patchWorkspace(current => ({ ...current, widget: next }))
    },
    updateProfile: async next => {
      if (!demo) {
        const payload = await mutate({ action: 'save_profile', workspaceId: workspace.id, profile: next })
        applyWorkspace(payload.workspace)
      } else patchWorkspace(current => ({ ...current, profile: next, name: next.name, city: next.location.split(',').at(-1)?.trim() || current.city, widget: { ...current.widget, businessName: next.name } }))
    },
    uploadLogo: async file => {
      if (demo) return
      const form = new FormData()
      form.set('workspaceId', workspace.id)
      form.set('file', file)
      const response = await fetch('/api/app/logo', { method: 'POST', body: form })
      const payload = await response.json().catch(() => null)
      if (!response.ok) throw new Error(payload?.error?.message ?? 'Could not save this logo.')
      applyWorkspace(payload.workspace)
    },
    uploadWidgetImage: async (file, kind) => {
      if (demo) return
      const form = new FormData()
      form.set('workspaceId', workspace.id)
      form.set('kind', kind)
      form.set('file', file)
      const response = await fetch('/api/app/widget-media', { method: 'POST', body: form })
      const payload = await response.json().catch(() => null)
      if (!response.ok) throw new Error(payload?.error?.message ?? 'Could not save this image.')
      applyWorkspace(payload.workspace)
    },
    removeWidgetImage: async kind => {
      if (demo) return
      const response = await fetch('/api/app/widget-media', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ workspaceId: workspace.id, kind }) })
      const payload = await response.json().catch(() => null)
      if (!response.ok) throw new Error(payload?.error?.message ?? 'Could not remove this image.')
      applyWorkspace(payload.workspace)
    },
    getAvailableTimes: getTimes,
    timesReady,
    isSlotAvailable,
    addBooking,
    addLead,
    updateLead: async (id, patch) => {
      if (!demo) {
        const payload = await mutate({ action: 'update_lead', workspaceId: workspace.id, leadId: id, patch })
        applyWorkspace(payload.workspace)
      } else patchWorkspace(current => ({ ...current, leads: current.leads.map(lead => lead.id === id ? { ...lead, ...patch } : lead) }))
    },
    updateLeadStatus: async (id, status) => {
      if (!demo) {
        const payload = await mutate({ action: 'update_lead', workspaceId: workspace.id, leadId: id, patch: { status } })
        applyWorkspace(payload.workspace)
      } else patchWorkspace(current => ({ ...current, leads: current.leads.map(lead => lead.id === id ? { ...lead, status: status as LeadStage } : lead) }))
    },
    cancelBooking: async id => {
      if (!demo) {
        const payload = await mutate({ action: 'cancel_booking', workspaceId: workspace.id, bookingId: id })
        applyWorkspace(payload.workspace)
        return
      }
      const booking = workspace.bookings.find(item => item.id === id)
      if (!booking) return
      patchWorkspace(current => ({ ...current, bookings: current.bookings.map(item => item.id === id ? { ...item, status: 'Cancelled' } : item) }))
      if (workspace.calendar.connected) await calendarAdapter.cancelEvent(booking)
    },
    rescheduleBooking: async (id, date, time) => {
      if (!demo) {
        const payload = await mutate({ action: 'reschedule_booking', workspaceId: workspace.id, bookingId: id, date, time })
        applyWorkspace(payload.workspace)
        return
      }
      const booking = workspace.bookings.find(item => item.id === id)
      if (!booking) return
      if (!slotIsAvailable({ date, service: findService(booking.service), settings: workspace.availability, bookings: workspace.bookings, time, ignoreBookingId: id })) {
        throw new Error('That time is no longer available.')
      }
      patchWorkspace(current => ({ ...current, bookings: current.bookings.map(item => item.id === id ? { ...booking, date, time } : item) }))
    },
    retryBookingSync: async (id, step) => {
      if (!demo) {
        const response = await fetch('/api/app/retry', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ workspaceId: workspace.id, bookingId: id, step }) })
        const payload = await response.json().catch(() => null)
        if (!response.ok) throw new Error(payload?.error?.message ?? 'Could not retry this sync.')
        await refresh(workspace.id)
        return
      }
      void id
      void step
    },
    setSimulateCrmFailure,
    simulateCrmFailure,
    refreshIntegrations: async () => { if (!demo) await refresh(workspace.id) },
    setIntegrationConnected: (kind, connected) => {
      if (!demo) {
        if (connected) {
          window.location.href = `/api/oauth/${kind === 'calendar' ? 'google' : 'gohighlevel'}/start?workspaceId=${workspace.id}`
          return
        }
        void fetch(`/api/oauth/${kind === 'calendar' ? 'google' : 'gohighlevel'}/disconnect`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ workspaceId: workspace.id }),
        }).then(() => refresh(workspace.id))
        return
      }
      patchWorkspace(current => kind === 'calendar' ? { ...current, calendar: { ...current.calendar, connected, lastSync: connected ? 'Today at 09:00' : 'Not connected' } } : { ...current, crm: { ...current.crm, connected, lastSync: connected ? 'Today at 09:00' : 'Not connected' } })
    },
    testIntegration: async kind => {
      if (!demo) {
        const connected = kind === 'calendar' ? workspace.calendar.connected : workspace.crm.connected
        if (!connected) return 'Needs connection'
        const response = await fetch(`/api/app/integrations?workspaceId=${workspace.id}&provider=${kind === 'calendar' ? 'google' : 'gohighlevel'}`)
        const body = await response.json().catch(() => null)
        if (!response.ok) return body?.error?.message ?? 'The connection could not be checked.'
        if (!body?.connected) return 'Reconnect this provider. Stored credentials are missing or revoked.'
        if (kind === 'calendar') {
          if (!body?.writeCalendar?.name) return 'Connected. Daymark could not create its Google calendar yet.'
          return `Connected. Bookings go to ${body.writeCalendar.name}.`
        }
        if (!Array.isArray(body.calendars) || body.calendars.length === 0) return 'Connected. Choose a calendar before live sync can run.'
        return `Connected. ${body.calendars.length} calendar${body.calendars.length === 1 ? '' : 's'} available.`
      }
      const connected = kind === 'calendar' ? workspace.calendar.connected : workspace.crm.connected
      if (!connected) return kind === 'calendar' ? 'Google Calendar is disconnected' : 'GoHighLevel is disconnected'
      const result = kind === 'calendar' ? await calendarAdapter.testConnection() : await crmAdapter.testConnection()
      return result.message
    },
    addAgentLog: entry => patchWorkspace(current => ({ ...current, agentLogs: [{ ...entry, id: nextId('AG') }, ...current.agentLogs] })),
    loading,
    live: !demo,
    today: demo ? DEMO_DATE : londonToday(),
    archiveService: async id => {
      if (!demo) {
        const payload = await mutate({ action: 'archive_service', workspaceId: workspace.id, serviceId: id })
        applyWorkspace(payload.workspace)
      } else patchWorkspace(current => ({ ...current, services: current.services.filter(item => item.id !== id) }))
    },
    signOut: async () => {
      await fetch('/api/app/sign-out', { method: 'POST' })
      router.push('/sign-in')
    },
  }

  if (!demo && loadError && (pathname.startsWith('/dashboard') || pathname.startsWith('/onboarding'))) {
    return (
      <StoreContext.Provider value={value}>
        <div className="flex min-h-dvh flex-col items-center justify-center gap-3 px-6 text-center">
          <p className="text-sm text-muted-foreground">{loadError}</p>
          <button type="button" className="text-sm font-semibold text-primary" onClick={() => { setLoading(true); setLoadError(''); void refresh() }}>Try again</button>
        </div>
      </StoreContext.Provider>
    )
  }

  if (!demo && (loading || (pathname.startsWith('/dashboard') && workspaces.length === 0)) && (pathname.startsWith('/dashboard') || pathname.startsWith('/onboarding'))) {
    return <StoreContext.Provider value={value}><div className="flex min-h-dvh items-center justify-center text-sm text-muted-foreground">Loading workspace…</div></StoreContext.Provider>
  }

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useDaymark() {
  const value = React.useContext(StoreContext)
  if (!value) throw new Error('useDaymark must be used inside DaymarkProvider')
  return value
}

export const initialAvailability = createWillowWorkspace().availability
