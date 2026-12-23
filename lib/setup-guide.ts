import type { WorkspaceData } from '@/lib/daymark-types'

export const SETUP_GUIDE_PAGES = {
  services: 'Services',
  availability: 'Availability',
  widget: 'Booking widget',
  'ai-bookings': 'AI bookings',
  integrations: 'Integrations',
  settings: 'Settings',
  bookings: 'Bookings',
  leads: 'Leads',
  analytics: 'Analytics',
  overview: 'Overview',
  guide: 'Setup guide',
} as const

export type SetupGuidePage = (typeof SETUP_GUIDE_PAGES)[keyof typeof SETUP_GUIDE_PAGES]

export type SetupStepId =
  | 'business'
  | 'services'
  | 'availability'
  | 'widget'
  | 'ai'
  | 'integrations'
  | 'daily'

export type SetupStep = {
  id: SetupStepId
  title: string
  summary: string
  page: SetupGuidePage
  optional?: boolean
  instructions: string[]
}

export const HOW_DAYMARK_WORKS = [
  {
    title: 'One calendar for every booking',
    text: 'Staff, your website and AI assistants all use the same services, hours and availability. A time booked in one place is blocked everywhere else.',
  },
  {
    title: 'Customers book on your website',
    text: 'Share a booking link, or paste the widget onto your site. Customers choose a service, pick a time and confirm. The appointment appears in Bookings.',
  },
  {
    title: 'AI assistants can request a time',
    text: 'A compatible assistant can check availability and prepare a booking. The customer still confirms on an approval page before the appointment is kept.',
  },
  {
    title: 'You run the day from this workspace',
    text: 'Overview shows today’s schedule. Bookings is the calendar. Leads holds enquiries. Setup is where you change services, hours, the widget, AI bookings and integrations.',
  },
] as const

export const SETUP_STEPS: SetupStep[] = [
  {
    id: 'business',
    title: 'Add your business details',
    summary: 'Customers see this name, location and contact information when they book.',
    page: 'Settings',
    instructions: [
      'Open Settings from the sidebar, or from More on a phone.',
      'Check the business name and public location.',
      'Add a contact email and phone number if you want customers to reach you.',
      'Set the time zone and time format, then choose Save changes.',
      'Upload a logo if you have one. It appears on the booking page.',
    ],
  },
  {
    id: 'services',
    title: 'Set the appointments people can book',
    summary: 'Each service has a duration, a meeting type and the channels that can offer it.',
    page: 'Services',
    instructions: [
      'Open Setup → Services.',
      'Edit the first service, or choose New service to add another appointment.',
      'Set the name, duration, description, and whether it is in person or by phone.',
      'Leave Website, AI bookings and Staff on if customers, assistants and your team should all be able to book it.',
      'Save the service. Use Copy link if you want a direct booking URL for that appointment.',
    ],
  },
  {
    id: 'availability',
    title: 'Set your opening hours',
    summary: 'Weekly hours, breaks and booking rules decide which times customers are offered.',
    page: 'Availability',
    instructions: [
      'Open Setup → Availability.',
      'Turn each day on or off, then set the opening and closing times.',
      'Add a weekday break if you close for lunch.',
      'Set the gap between bookings, how soon someone can book, and how far ahead the calendar is open.',
      'Add a date override for holidays or one-off closures, then choose Save changes.',
    ],
  },
  {
    id: 'widget',
    title: 'Put booking on your website',
    summary: 'Share a booking link straight away, or install the widget on your own site.',
    page: 'Booking widget',
    instructions: [
      'Open Setup → Booking widget.',
      'Use Brand, Style, Wording, Questions and Confirmation to match the form to your business.',
      'Open Install. Copy the booking link if you want to share it as-is.',
      'To embed the form, copy the installation code and paste it on your website.',
      'Choose Test installation to check the form, then save any design changes.',
    ],
  },
  {
    id: 'ai',
    title: 'Choose how AI bookings work',
    summary: 'You decide whether website assistants and connected AI products can request appointments.',
    page: 'AI bookings',
    optional: true,
    instructions: [
      'Open Setup → AI bookings.',
      'On Setup, turn Website AI booking on if a compatible browser assistant should help customers on your site.',
      'Turn External AI assistants on if a connected assistant should request a booking without opening your website.',
      'Use Simulate booking to walk through a test request.',
      'A live AI booking still needs the customer to confirm on the approval page.',
    ],
  },
  {
    id: 'integrations',
    title: 'Connect calendar and CRM',
    summary: 'Google Calendar can block busy times. GoHighLevel can keep contacts up to date.',
    page: 'Integrations',
    optional: true,
    instructions: [
      'Open Setup → Integrations.',
      'Connect Google Calendar if you want Daymark to read busy times and write confirmed appointments to a Daymark calendar.',
      'Connect GoHighLevel if you want contacts and appointments copied into that CRM.',
      'If a provider still says Needs connection, the account credentials are not set up yet. Bookings still work without it.',
    ],
  },
  {
    id: 'daily',
    title: 'Use the workspace day to day',
    summary: 'Once booking is live, this is where appointments and enquiries arrive.',
    page: 'Overview',
    instructions: [
      'Overview shows today’s schedule, recent bookings and a short activity chart.',
      'Bookings lists every appointment. Open one to reschedule or cancel it. Use New booking to add a visit yourself.',
      'Leads holds people who enquired. Open a lead to follow up or book them in.',
      'Analytics shows where bookings came from once the widget or booking page is in use.',
      'Preview widget in the top bar opens the public booking page for this business.',
    ],
  },
]

type StoredGuide = {
  started?: boolean
  dismissed?: boolean
  done?: SetupStepId[]
}

function storageKey(workspaceId: string) {
  return `daymark.setup-guide.${workspaceId}`
}

export function readSetupGuide(workspaceId: string): StoredGuide {
  if (typeof window === 'undefined' || !workspaceId) return {}
  try {
    const raw = window.localStorage.getItem(storageKey(workspaceId))
    return raw ? JSON.parse(raw) as StoredGuide : {}
  } catch {
    return {}
  }
}

export function writeSetupGuide(workspaceId: string, next: StoredGuide) {
  if (typeof window === 'undefined' || !workspaceId) return
  window.localStorage.setItem(storageKey(workspaceId), JSON.stringify(next))
}

export function startSetupGuide(workspaceId: string) {
  const current = readSetupGuide(workspaceId)
  writeSetupGuide(workspaceId, { ...current, started: true, dismissed: false })
}

export function dashboardHref(page: SetupGuidePage) {
  if (page === 'AI bookings') return '/dashboard?view=ai-bookings&tab=setup'
  if (page === 'Setup guide') return '/dashboard?page=guide'
  const slug = Object.entries(SETUP_GUIDE_PAGES).find(([, name]) => name === page)?.[0]
  return slug && slug !== 'overview' ? `/dashboard?page=${slug}` : '/dashboard'
}

export function pageFromSearch(params: URLSearchParams): SetupGuidePage | null {
  if (params.get('page') === 'guide') return 'Setup guide'
  const page = params.get('page')
  if (page && page in SETUP_GUIDE_PAGES) return SETUP_GUIDE_PAGES[page as keyof typeof SETUP_GUIDE_PAGES]
  return null
}

export function detectCompletedSteps(workspace: WorkspaceData): SetupStepId[] {
  const done: SetupStepId[] = []
  if (workspace.widget.lastSeenAt || workspace.bookings.some(booking => booking.source === 'Website')) done.push('widget')
  if (workspace.bookings.some(booking => booking.source === 'AI agent')) done.push('ai')
  if (workspace.calendar.connected || workspace.crm.connected) done.push('integrations')
  if (workspace.bookings.length > 0 || workspace.leads.length > 0) done.push('daily')
  return done
}

export function mergeCompletedSteps(workspace: WorkspaceData, stored: StoredGuide): SetupStepId[] {
  return Array.from(new Set([...(stored.done ?? []), ...detectCompletedSteps(workspace)]))
}
