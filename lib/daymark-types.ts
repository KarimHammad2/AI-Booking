export const DEMO_DATE = '2027-01-19'
export const DEMO_TIME = '09:00'
export const DEMO_NOW_LABEL = 'Tuesday, 19 January 2027'
export const TIMEZONE = 'Europe/London'

export type BookingSource = 'Website' | 'AI agent' | 'Manual' | 'Unknown'
export type BookingStatus = 'Confirmed' | 'Cancelled' | 'Pending' | 'Completed' | 'No-show'
export type LeadStage = 'New' | 'Follow-up' | 'Contacted' | 'Booked'
export type MeetingType = 'In person' | 'By phone'
export type DateOverrideKind = 'closed' | 'morning' | 'custom'

export type DaymarkService = {
  id: string
  name: string
  duration: number
  location: string
  description: string
  meetingType: MeetingType
  colour: string
  active: boolean
  channels: { website: boolean; ai: boolean; staff: boolean }
}

export type Booking = {
  id: string
  name: string
  email: string
  phone?: string
  service: string
  date: string
  time: string
  duration: number
  source: BookingSource
  status: BookingStatus
  location: string
  calendarSynced: boolean
  crmSynced: boolean
  calendarState?: string
  crmState?: string
  createdAt: string
  note?: string
  answers?: Array<{ fieldId: string; label: string; type: string; value: string | string[] | boolean }>
}

export type Lead = {
  id: string
  name: string
  email: string
  phone: string
  created: string
  lastActivity: string
  source: BookingSource
  status: LeadStage
  service?: string
  enquiry?: string
  note?: string
  crmSynced: boolean
}

export type DateOverride = {
  date: string
  kind: DateOverrideKind
  start?: string
  end?: string
  note?: string
}

export type DayHours = { start: string; end: string }

export type AvailabilitySettings = {
  daysOpen: boolean[]
  openingTime: string
  closingTime: string
  dayHours?: DayHours[]
  lunchEnabled: boolean
  lunchStart: string
  lunchEnd: string
  bufferMinutes: number
  minimumNoticeMinutes: number
  bookingWindowDays: number
  avoidCalendarConflicts: boolean
  calendarBusy: Array<{ date: string; start: string; end: string; title: string }>
  dateOverrides: DateOverride[]
}

export type WidgetSettings = {
  businessName: string
  heading: string
  buttonText: string
  accent: string
  showServiceDetails: boolean
  showDaymarkBranding: boolean
  installationId?: string
  published?: boolean
  config?: import('@/lib/widget-config').WidgetConfig
  lastSeenAt?: string | null
  lastSeenOrigin?: string | null
}

export type BusinessProfile = {
  name: string
  location: string
  email: string
  phone: string
  timezone: string
  timeFormat: '24 hours' | '12 hours'
}

export type IntegrationState = {
  connected: boolean
  lastSync: string
  failNextCrm?: boolean
}

export type SyncEvent = {
  id: string
  event: string
  integration: 'Google Calendar' | 'GoHighLevel'
  time: string
  status: 'Synced' | 'Retry needed'
  bookingId?: string
}

export type AgentLog = {
  id: string
  time: string
  connection: 'WebMCP' | 'Remote MCP'
  customer: string
  service: string
  outcome: 'Confirmed' | 'Cancelled' | 'Slot taken'
}

export type WorkspaceData = {
  id: string
  slug: string
  name: string
  city: string
  kind: 'nursery' | 'studio'
  logoUrl?: string | null
  profile: BusinessProfile
  services: DaymarkService[]
  bookings: Booking[]
  leads: Lead[]
  availability: AvailabilitySettings
  widget: WidgetSettings
  calendar: IntegrationState
  crm: IntegrationState
  syncHistory: SyncEvent[]
  agentLogs: AgentLog[]
}

export type OwnerProfile = {
  name: string
  email: string
  role: string
  language: string
}
