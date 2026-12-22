'use client'

import * as React from 'react'
import { calendarAdapter, crmAdapter } from '@/lib/adapters'
import { getAvailableTimes, slotIsAvailable } from '@/lib/availability'
import { createEmptyWorkspace, createNorthfieldWorkspace, createWillowWorkspace } from '@/lib/daymark-seed'
import { DEMO_DATE, type AgentLog, type AvailabilitySettings, type Booking, type BookingSource, type BusinessProfile, type DaymarkService, type Lead, type LeadStage, type OwnerProfile, type SyncEvent, type WidgetSettings, type WorkspaceData } from '@/lib/daymark-types'

export type { Booking, BookingSource, DaymarkService, Lead, AvailabilitySettings, WidgetSettings }
export { willowServices as services } from '@/lib/daymark-seed'

type BookingInput = Omit<Booking, 'id' | 'calendarSynced' | 'crmSynced' | 'status' | 'createdAt'> & { createdAt?: string; note?: string }

type Store = {
  owner: OwnerProfile
  updateOwner: (next: OwnerProfile) => void
  workspaces: WorkspaceData[]
  workspace: WorkspaceData
  workspaceId: string
  switchWorkspace: (id: string) => void
  addWorkspace: (input: Parameters<typeof createEmptyWorkspace>[0]) => WorkspaceData
  bookings: Booking[]
  leads: Lead[]
  serviceList: DaymarkService[]
  availability: AvailabilitySettings
  widgetSettings: WidgetSettings
  saveServices: (items: DaymarkService[]) => void
  updateService: (service: DaymarkService) => void
  updateAvailability: (next: AvailabilitySettings) => void
  updateWidgetSettings: (next: WidgetSettings) => void
  updateProfile: (next: BusinessProfile) => void
  getAvailableTimes: (date: string, serviceName: string, ignoreBookingId?: string) => string[]
  isSlotAvailable: (date: string, serviceName: string, time: string, ignoreBookingId?: string) => boolean
  addBooking: (booking: BookingInput, source?: BookingSource) => Promise<Booking>
  addLead: (lead: Omit<Lead, 'id' | 'created' | 'status' | 'lastActivity' | 'crmSynced'> & { status?: LeadStage; crmSynced?: boolean }) => Lead
  updateLead: (id: string, patch: Partial<Lead>) => void
  updateLeadStatus: (id: string, status: string) => void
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

export function DaymarkProvider({ children }: { children: React.ReactNode }) {
  const [owner, setOwner] = React.useState<OwnerProfile>({ name: 'Nick Williams', email: 'nick@example.com', role: 'Workspace owner' })
  const [workspaces, setWorkspaces] = React.useState<WorkspaceData[]>(() => [createWillowWorkspace(), createNorthfieldWorkspace()])
  const [workspaceId, setWorkspaceId] = React.useState('ws-willow')
  const [simulateCrmFailure, setSimulateCrmFailure] = React.useState(false)
  const [loading] = React.useState(false)
  const workspace = workspaces.find(item => item.id === workspaceId) ?? workspaces[0]

  const patchWorkspace = React.useCallback((updater: (current: WorkspaceData) => WorkspaceData) => {
    setWorkspaces(current => current.map(item => item.id === workspaceId ? updater(item) : item))
  }, [workspaceId])

  const findService = React.useCallback((name: string) => workspace.services.find(item => item.name === name), [workspace.services])

  const getTimes = React.useCallback((date: string, serviceName: string, ignoreBookingId?: string) => {
    return getAvailableTimes({ date, service: findService(serviceName), settings: workspace.availability, bookings: workspace.bookings, ignoreBookingId })
  }, [findService, workspace.availability, workspace.bookings])

  const isSlotAvailable = React.useCallback((date: string, serviceName: string, time: string, ignoreBookingId?: string) => {
    return slotIsAvailable({ date, service: findService(serviceName), settings: workspace.availability, bookings: workspace.bookings, ignoreBookingId, time })
  }, [findService, workspace.availability, workspace.bookings])

  const pushSync = (current: WorkspaceData, event: Omit<SyncEvent, 'id'>): WorkspaceData => ({
    ...current,
    syncHistory: [{ ...event, id: nextId('SY') }, ...current.syncHistory],
  })

  const addBooking = React.useCallback(async (input: BookingInput, source: BookingSource = input.source) => {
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
  }, [findService, patchWorkspace, simulateCrmFailure, workspace])

  const addLead = React.useCallback((input: Omit<Lead, 'id' | 'created' | 'status' | 'lastActivity' | 'crmSynced'> & { status?: LeadStage; crmSynced?: boolean }) => {
    const existing = workspace.leads.find(lead => lead.email.trim().toLowerCase() === input.email.trim().toLowerCase())
    if (existing) return existing
    const lead: Lead = { ...input, id: nextId('LD'), created: DEMO_DATE, lastActivity: 'Today, 09:00', status: input.status ?? 'New', crmSynced: Boolean(input.crmSynced) }
    patchWorkspace(current => ({ ...current, leads: [lead, ...current.leads] }))
    return lead
  }, [patchWorkspace, workspace.leads])

  const cancelBooking = React.useCallback(async (id: string) => {
    const booking = workspace.bookings.find(item => item.id === id)
    if (!booking) return
    patchWorkspace(current => ({ ...current, bookings: current.bookings.map(item => item.id === id ? { ...item, status: 'Cancelled' } : item) }))
    if (workspace.calendar.connected) await calendarAdapter.cancelEvent(booking)
    patchWorkspace(current => pushSync({ ...current, bookings: current.bookings.map(item => item.id === id ? { ...item, calendarSynced: true, crmSynced: true } : item) }, { event: `Appointment cancelled · ${booking.name}`, integration: 'Google Calendar', time: '09:00', status: 'Synced', bookingId: id }))
  }, [patchWorkspace, workspace])

  const rescheduleBooking = React.useCallback(async (id: string, date: string, time: string) => {
    const booking = workspace.bookings.find(item => item.id === id)
    if (!booking) return
    if (!slotIsAvailable({ date, service: findService(booking.service), settings: workspace.availability, bookings: workspace.bookings, time, ignoreBookingId: id })) {
      throw new Error('That time is no longer available.')
    }
    const nextBooking = { ...booking, date, time }
    patchWorkspace(current => ({ ...current, bookings: current.bookings.map(item => item.id === id ? nextBooking : item) }))
    if (workspace.calendar.connected) await calendarAdapter.updateEvent(nextBooking)
    patchWorkspace(current => pushSync(current, { event: `Appointment updated · ${booking.name}`, integration: 'Google Calendar', time: '09:00', status: 'Synced', bookingId: id }))
  }, [findService, patchWorkspace, workspace])

  const retryBookingSync = React.useCallback(async (id: string, step: 'calendar' | 'crm') => {
    const booking = workspace.bookings.find(item => item.id === id)
    if (!booking) return
    if (step === 'calendar') {
      if (!workspace.calendar.connected) {
        patchWorkspace(current => pushSync({ ...current, bookings: current.bookings.map(item => item.id === id ? { ...item, calendarSynced: false } : item) }, { event: `Appointment added · ${booking.name}`, integration: 'Google Calendar', time: '09:00', status: 'Retry needed', bookingId: id }))
        return
      }
      const result = await calendarAdapter.createEvent(booking)
      patchWorkspace(current => pushSync({ ...current, bookings: current.bookings.map(item => item.id === id ? { ...item, calendarSynced: result.ok } : item) }, { event: `Appointment added · ${booking.name}`, integration: 'Google Calendar', time: '09:00', status: result.ok ? 'Synced' : 'Retry needed', bookingId: id }))
      return
    }
    if (!workspace.crm.connected) {
      patchWorkspace(current => pushSync({ ...current, bookings: current.bookings.map(item => item.id === id ? { ...item, crmSynced: false } : item), leads: current.leads.map(lead => lead.email.toLowerCase() === booking.email.toLowerCase() ? { ...lead, crmSynced: false } : lead) }, { event: `Contact updated · ${booking.name}`, integration: 'GoHighLevel', time: '09:00', status: 'Retry needed', bookingId: id }))
      return
    }
    const result = await crmAdapter.syncBooking(booking, false)
    patchWorkspace(current => pushSync({ ...current, bookings: current.bookings.map(item => item.id === id ? { ...item, crmSynced: result.ok } : item), leads: current.leads.map(lead => lead.email.toLowerCase() === booking.email.toLowerCase() ? { ...lead, crmSynced: result.ok } : lead) }, { event: `Contact updated · ${booking.name}`, integration: 'GoHighLevel', time: '09:00', status: result.ok ? 'Synced' : 'Retry needed', bookingId: id }))
  }, [patchWorkspace, workspace.bookings, workspace.calendar.connected, workspace.crm.connected])

  const value: Store = {
    owner,
    updateOwner: setOwner,
    workspaces,
    workspace,
    workspaceId,
    switchWorkspace: setWorkspaceId,
    addWorkspace: input => {
      const created = createEmptyWorkspace(input)
      setWorkspaces(current => [...current, created])
      setWorkspaceId(created.id)
      return created
    },
    bookings: workspace.bookings,
    leads: workspace.leads,
    serviceList: workspace.services,
    availability: workspace.availability,
    widgetSettings: workspace.widget,
    saveServices: items => patchWorkspace(current => ({ ...current, services: items })),
    updateService: service => patchWorkspace(current => ({ ...current, services: current.services.map(item => item.id === service.id ? service : item) })),
    updateAvailability: next => patchWorkspace(current => ({ ...current, availability: next })),
    updateWidgetSettings: next => patchWorkspace(current => ({ ...current, widget: next })),
    updateProfile: next => patchWorkspace(current => ({ ...current, profile: next, name: next.name, city: next.location.split(',').at(-1)?.trim() || current.city, widget: { ...current.widget, businessName: next.name } })),
    getAvailableTimes: getTimes,
    isSlotAvailable,
    addBooking,
    addLead,
    updateLead: (id, patch) => patchWorkspace(current => ({ ...current, leads: current.leads.map(lead => lead.id === id ? { ...lead, ...patch } : lead) })),
    updateLeadStatus: (id, status) => patchWorkspace(current => ({ ...current, leads: current.leads.map(lead => lead.id === id ? { ...lead, status: status as LeadStage } : lead) })),
    cancelBooking,
    rescheduleBooking,
    retryBookingSync,
    setSimulateCrmFailure,
    simulateCrmFailure,
    refreshIntegrations: async () => {
      if (workspace.calendar.connected) await calendarAdapter.testConnection()
      if (workspace.crm.connected) await crmAdapter.testConnection()
      patchWorkspace(current => ({
        ...current,
        calendar: { ...current.calendar, lastSync: current.calendar.connected ? 'Today at 09:00' : 'Not connected' },
        crm: { ...current.crm, lastSync: current.crm.connected ? 'Today at 09:00' : 'Not connected' },
      }))
    },
    setIntegrationConnected: (kind, connected) => patchWorkspace(current => kind === 'calendar' ? { ...current, calendar: { ...current.calendar, connected, lastSync: connected ? 'Today at 09:00' : 'Not connected' } } : { ...current, crm: { ...current.crm, connected, lastSync: connected ? 'Today at 09:00' : 'Not connected' } }),
    testIntegration: async kind => {
      const connected = kind === 'calendar' ? workspace.calendar.connected : workspace.crm.connected
      if (!connected) return kind === 'calendar' ? 'Google Calendar is disconnected' : 'GoHighLevel is disconnected'
      const result = kind === 'calendar' ? await calendarAdapter.testConnection() : await crmAdapter.testConnection()
      return result.message
    },
    addAgentLog: entry => patchWorkspace(current => ({ ...current, agentLogs: [{ ...entry, id: nextId('AG') }, ...current.agentLogs] })),
    loading,
  }

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useDaymark() {
  const value = React.useContext(StoreContext)
  if (!value) throw new Error('useDaymark must be used inside DaymarkProvider')
  return value
}

export const initialAvailability = createWillowWorkspace().availability
