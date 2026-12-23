import { DEMO_DATE, type AgentLog, type AvailabilitySettings, type Booking, type DaymarkService, type Lead, type LeadStage, type SyncEvent, type WorkspaceData } from '@/lib/daymark-types'
import { defaultWidgetConfig } from '@/lib/widget-config'

export const willowServices: DaymarkService[] = [
  { id: 'svc-tour', name: 'Nursery tour', duration: 30, location: 'Didsbury, Manchester', description: 'Meet the team and explore our rooms and garden.', meetingType: 'In person', colour: '#279271', active: true, channels: { website: true, ai: true, staff: true } },
  { id: 'svc-call', name: 'Parent call', duration: 15, location: 'Phone call', description: 'Speak to our team about hours, fees and available places.', meetingType: 'By phone', colour: '#9781DB', active: true, channels: { website: true, ai: true, staff: true } },
  { id: 'svc-visit', name: 'Settling-in visit', duration: 45, location: 'Didsbury, Manchester', description: 'Help your child get comfortable before their first day.', meetingType: 'In person', colour: '#E09B51', active: true, channels: { website: true, ai: false, staff: true } },
]

export const defaultAvailability: AvailabilitySettings = {
  daysOpen: [true, true, true, true, true, false, false],
  openingTime: '09:00',
  closingTime: '17:00',
  lunchEnabled: true,
  lunchStart: '12:00',
  lunchEnd: '13:00',
  bufferMinutes: 0,
  minimumNoticeMinutes: 30,
  bookingWindowDays: 60,
  avoidCalendarConflicts: true,
  calendarBusy: [
    { date: '2027-01-21', start: '09:00', end: '09:30', title: 'Staff meeting' },
  ],
  dateOverrides: [
    { date: '2027-01-28', kind: 'closed', note: 'Staff training' },
    { date: '2027-01-29', kind: 'morning', start: '09:00', end: '12:00', note: 'Morning only' },
  ],
}

const featuredBookings: Booking[] = [
  { id: 'DM-1018', name: 'Oliver Cole', email: 'oliver.cole@example.com', phone: '+44 7700 900118', service: 'Nursery tour', date: '2027-01-18', time: '09:00', duration: 30, source: 'Website', status: 'Confirmed', location: 'Didsbury, Manchester', calendarSynced: true, crmSynced: true, createdAt: '2027-01-12T10:04:00' },
  { id: 'DM-1019', name: 'Mia Scott', email: 'mia.scott@example.com', phone: '+44 7700 900119', service: 'Settling-in visit', date: '2027-01-18', time: '10:30', duration: 45, source: 'Website', status: 'Confirmed', location: 'Didsbury, Manchester', calendarSynced: true, crmSynced: true, createdAt: '2027-01-12T11:20:00' },
  { id: 'DM-1020', name: 'Ava Jones', email: 'ava.jones@example.com', phone: '+44 7700 900120', service: 'Parent call', date: '2027-01-18', time: '13:00', duration: 15, source: 'AI agent', status: 'Confirmed', location: 'Phone call', calendarSynced: true, crmSynced: true, createdAt: '2027-01-13T09:12:00' },
  { id: 'DM-1021', name: 'Luca Shaw', email: 'luca.shaw@example.com', phone: '+44 7700 900121', service: 'Nursery tour', date: '2027-01-18', time: '14:30', duration: 30, source: 'Website', status: 'Confirmed', location: 'Didsbury, Manchester', calendarSynced: true, crmSynced: true, createdAt: '2027-01-13T14:40:00' },
  { id: 'DM-1042', name: 'Amelia Price', email: 'amelia@example.com', phone: '+44 7700 900123', service: 'Nursery tour', date: '2027-01-19', time: '09:30', duration: 30, source: 'Website', status: 'Confirmed', location: 'Didsbury, Manchester', calendarSynced: true, crmSynced: true, createdAt: '2027-01-18T16:42:00' },
  { id: 'DM-1043', name: 'Oliver Hughes', email: 'oliver.hughes@example.com', phone: '+44 7700 900124', service: 'Parent call', date: '2027-01-19', time: '11:00', duration: 15, source: 'AI agent', status: 'Confirmed', location: 'Phone call', calendarSynced: true, crmSynced: true, createdAt: '2027-01-16T09:18:00' },
  { id: 'DM-1044', name: 'Priya Shah', email: 'priya.shah@example.com', phone: '+44 7700 900125', service: 'Nursery tour', date: '2027-01-19', time: '13:30', duration: 30, source: 'Website', status: 'Confirmed', location: 'Didsbury, Manchester', calendarSynced: true, crmSynced: true, createdAt: '2027-01-15T11:02:00' },
  { id: 'DM-1045', name: 'Henry Ellis', email: 'henry.ellis@example.com', phone: '+44 7700 900126', service: 'Settling-in visit', date: '2027-01-19', time: '15:00', duration: 45, source: 'Website', status: 'Confirmed', location: 'Didsbury, Manchester', calendarSynced: true, crmSynced: true, createdAt: '2027-01-14T15:30:00' },
  { id: 'DM-1031', name: 'James Wilson', email: 'james@example.com', phone: '+44 7700 900127', service: 'Parent call', date: '2027-01-20', time: '09:30', duration: 15, source: 'Website', status: 'Confirmed', location: 'Phone call', calendarSynced: true, crmSynced: true, createdAt: '2027-01-18T18:20:00' },
  { id: 'DM-1032', name: 'Grace Hall', email: 'grace@example.com', phone: '+44 7700 900128', service: 'Nursery tour', date: '2027-01-20', time: '11:00', duration: 30, source: 'Website', status: 'Confirmed', location: 'Didsbury, Manchester', calendarSynced: true, crmSynced: true, createdAt: '2027-01-18T13:15:00' },
  { id: 'DM-1033', name: 'Isla King', email: 'isla.king@example.com', phone: '+44 7700 900129', service: 'Settling-in visit', date: '2027-01-20', time: '14:00', duration: 45, source: 'AI agent', status: 'Confirmed', location: 'Didsbury, Manchester', calendarSynced: true, crmSynced: true, createdAt: '2027-01-17T10:44:00' },
  { id: 'DM-1034', name: 'Theo Barnes', email: 'theo.barnes@example.com', phone: '+44 7700 900130', service: 'Nursery tour', date: '2027-01-20', time: '15:30', duration: 30, source: 'Website', status: 'Confirmed', location: 'Didsbury, Manchester', calendarSynced: true, crmSynced: true, createdAt: '2027-01-16T16:08:00' },
  { id: 'DM-1028', name: 'Charlotte Bell', email: 'charlotte@example.com', phone: '+44 7700 900131', service: 'Nursery tour', date: '2027-01-21', time: '10:00', duration: 30, source: 'AI agent', status: 'Confirmed', location: 'Didsbury, Manchester', calendarSynced: true, crmSynced: true, createdAt: '2027-01-18T18:42:00' },
  { id: 'DM-1035', name: 'Leah Taylor', email: 'leah.taylor@example.com', phone: '+44 7700 900132', service: 'Nursery tour', date: '2027-01-21', time: '11:30', duration: 30, source: 'Website', status: 'Confirmed', location: 'Didsbury, Manchester', calendarSynced: true, crmSynced: true, createdAt: '2027-01-15T09:50:00' },
  { id: 'DM-1036', name: 'Eva Khan', email: 'eva.khan@example.com', phone: '+44 7700 900133', service: 'Parent call', date: '2027-01-21', time: '13:30', duration: 15, source: 'AI agent', status: 'Confirmed', location: 'Phone call', calendarSynced: true, crmSynced: true, createdAt: '2027-01-14T12:11:00' },
  { id: 'DM-1037', name: 'Ben Clarke', email: 'ben.clarke@example.com', phone: '+44 7700 900134', service: 'Nursery tour', date: '2027-01-21', time: '15:30', duration: 30, source: 'Website', status: 'Confirmed', location: 'Didsbury, Manchester', calendarSynced: true, crmSynced: true, createdAt: '2027-01-13T16:22:00' },
  { id: 'DM-1038', name: 'Emma Cook', email: 'emma.cook@example.com', phone: '+44 7700 900135', service: 'Parent call', date: '2027-01-22', time: '11:00', duration: 15, source: 'AI agent', status: 'Confirmed', location: 'Phone call', calendarSynced: true, crmSynced: true, createdAt: '2027-01-15T08:40:00' },
  { id: 'DM-1026', name: 'Sophie Clarke', email: 'sophie@example.com', phone: '+44 7700 900136', service: 'Nursery tour', date: '2027-01-22', time: '14:00', duration: 30, source: 'AI agent', status: 'Confirmed', location: 'Didsbury, Manchester', calendarSynced: true, crmSynced: true, createdAt: '2027-01-18T18:10:00' },
  { id: 'DM-1039', name: 'Liam Wright', email: 'liam.wright@example.com', phone: '+44 7700 900137', service: 'Settling-in visit', date: '2027-01-22', time: '15:30', duration: 45, source: 'Website', status: 'Confirmed', location: 'Didsbury, Manchester', calendarSynced: true, crmSynced: true, createdAt: '2027-01-14T09:05:00' },
  { id: 'DM-1025', name: 'Noah Brooks', email: 'noah@example.com', phone: '+44 7700 900138', service: 'Settling-in visit', date: '2027-01-25', time: '11:00', duration: 45, source: 'Website', status: 'Confirmed', location: 'Didsbury, Manchester', calendarSynced: true, crmSynced: true, createdAt: '2027-01-18T18:00:00' },
]

const extraSpecs: Array<[string, string, number, string, number, Booking['source']]> = [
  ['Alba', 'Price', 4, '09:00', 1, 'Website'],
  ['Tom', 'Lane', 4, '11:00', 2, 'Website'],
  ['Sara', 'Stone', 5, '09:00', 2, 'Website'],
  ['Ruby', 'West', 5, '11:00', 0, 'Website'],
  ['Leo', 'Reed', 6, '09:00', 0, 'Website'],
  ['Owen', 'Dunn', 7, '09:00', 1, 'Website'],
  ['Paul', 'Green', 7, '11:00', 2, 'Website'],
  ['Alice', 'Shaw', 7, '14:00', 0, 'AI agent'],
  ['Ava', 'Turner', 8, '09:00', 2, 'Website'],
  ['Louis', 'Reed', 8, '11:00', 0, 'AI agent'],
  ['Chris', 'Ford', 11, '09:00', 2, 'Website'],
  ['Eliza', 'Moon', 12, '09:00', 0, 'AI agent'],
  ['George', 'Ford', 12, '11:00', 1, 'Website'],
  ['Alex', 'Hart', 12, '14:00', 2, 'Website'],
  ['Ella', 'Reed', 13, '09:00', 1, 'Website'],
  ['Hugo', 'Bell', 13, '11:00', 2, 'AI agent'],
  ['Joe', 'West', 14, '09:00', 2, 'Website'],
  ['Isabel', 'Moore', 14, '11:00', 0, 'AI agent'],
  ['Finn', 'Owen', 15, '09:00', 0, 'AI agent'],
  ['Dina', 'Cole', 15, '11:00', 1, 'Website'],
  ['Freya', 'Lane', 26, '09:00', 0, 'Website'],
  ['Arthur', 'Young', 27, '10:00', 2, 'Website'],
]

function extraBookings(): Booking[] {
  return extraSpecs.map(([first, last, day, time, serviceIndex, source], index) => {
    const service = willowServices[serviceIndex]
    return {
      id: `DM-${1100 + index}`,
      name: `${first} ${last}`,
      email: `${first.toLowerCase()}.${last.toLowerCase()}@example.com`,
      phone: `+44 7700 901${String(index).padStart(3, '0')}`,
      service: service.name,
      date: `2027-01-${String(day).padStart(2, '0')}`,
      time,
      duration: service.duration,
      source,
      status: 'Confirmed',
      location: service.location,
      calendarSynced: true,
      crmSynced: true,
      createdAt: `2027-01-${String(6 + (index % 8)).padStart(2, '0')}T10:00:00`,
    }
  })
}

const willowBookings = [...featuredBookings, ...extraBookings()]

const featuredLeads: Lead[] = [
  { id: 'LD-0060', name: 'Ella Reed', email: 'ella@example.com', phone: '+44 7700 900456', created: DEMO_DATE, lastActivity: 'Today, 08:54', source: 'Website', status: 'New', service: 'Nursery tour', enquiry: 'Could we come in on Friday morning for a tour? Around half past ten would be ideal for us.', crmSynced: true },
  { id: 'LD-0059', name: 'Lily Carter', email: 'lily@example.com', phone: '+44 7700 900457', created: DEMO_DATE, lastActivity: 'Today, 08:35', source: 'AI agent', status: 'Follow-up', service: 'Parent call', enquiry: 'I would like a call to talk through fees and available places.', crmSynced: true },
  { id: 'LD-0058', name: 'Lucas Young', email: 'lucas@example.com', phone: '+44 7700 900458', created: '2027-01-18', lastActivity: 'Yesterday, 15:10', source: 'Website', status: 'Contacted', service: 'Settling-in visit', enquiry: 'We are preparing for our first day and would like a settling-in visit.', crmSynced: true },
]

function bookedLeadFrom(booking: Booking, index: number): Lead {
  return {
    id: `LD-${String(1001 + index).padStart(4, '0')}`,
    name: booking.name,
    email: booking.email,
    phone: booking.phone ?? '',
    created: booking.createdAt.slice(0, 10),
    lastActivity: booking.date === DEMO_DATE ? 'Today, 08:12' : booking.createdAt.startsWith('2027-01-18') ? 'Yesterday, 16:43' : `${booking.createdAt.slice(8, 10)} Jan, 10:00`,
    source: booking.source,
    status: 'Booked',
    service: booking.service,
    enquiry: `I would like to book a ${booking.service.toLowerCase()}.`,
    crmSynced: booking.crmSynced,
  }
}

function remainingLeads(): Lead[] {
  const stages: LeadStage[] = ['New', 'New', 'New', 'New', 'New', 'New', 'Follow-up', 'Follow-up', 'Follow-up', 'Follow-up', 'Contacted', 'Contacted', 'Contacted', 'Contacted', 'Contacted']
  const names = ['Maya Patel', 'Jonah Blake', 'Nina Walsh', 'Felix Grant', 'Ruby Quinn', 'Oscar Dean', 'Ivy Brooks', 'Leo Hart', 'Amelia Cole', 'Harry Dunn', 'Poppy Shaw', 'Jude Ellis', 'Freya King', 'Arthur Reed', 'Daisy Moon']
  return stages.map((status, index) => ({
    id: `LD-${String(2001 + index).padStart(4, '0')}`,
    name: names[index],
    email: `${names[index].split(' ')[0].toLowerCase()}${index}@example.com`,
    phone: `+44 7700 902${String(index).padStart(3, '0')}`,
    created: `2027-01-${String(8 + (index % 11)).padStart(2, '0')}`,
    lastActivity: index < 4 ? 'Today, 08:10' : 'Yesterday, 14:20',
    source: 'Manual',
    status,
    service: willowServices[index % 3].name,
    enquiry: 'Please could you share more about availability?',
    crmSynced: false,
  }))
}

const bookedLeads = willowBookings.map(bookedLeadFrom)
const websiteBooked = bookedLeads.filter(lead => lead.source === 'Website')
const aiBooked = bookedLeads.filter(lead => lead.source === 'AI agent')

function takeBooked(countWebsite: number, countAi: number) {
  return [...websiteBooked.slice(0, countWebsite), ...aiBooked.slice(0, countAi)]
}

const willowLeads: Lead[] = [
  ...featuredLeads,
  ...remainingLeads(),
  ...takeBooked(29, 13),
]

const willowSync: SyncEvent[] = [
  { id: 'SY-1', event: 'Contact created · Ella Reed', integration: 'GoHighLevel', time: '08:54', status: 'Synced' },
  { id: 'SY-2', event: 'Appointment added · Charlotte Bell', integration: 'Google Calendar', time: '08:12', status: 'Synced' },
  { id: 'SY-3', event: 'Contact updated · Charlotte Bell', integration: 'GoHighLevel', time: '08:12', status: 'Synced' },
  { id: 'SY-4', event: 'Appointment added · James Wilson', integration: 'Google Calendar', time: 'Yesterday, 17:20', status: 'Synced' },
]

const willowLogs: AgentLog[] = [
  { id: 'AG-1', time: 'Today, 08:51', connection: 'WebMCP', customer: 'Alex Morgan', service: 'Nursery tour', outcome: 'Confirmed' },
  { id: 'AG-2', time: 'Today, 08:34', connection: 'Remote MCP', customer: 'Taylor Lee', service: 'Parent call', outcome: 'Cancelled' },
  { id: 'AG-3', time: 'Yesterday, 15:10', connection: 'Remote MCP', customer: 'Riley Shaw', service: 'Nursery tour', outcome: 'Slot taken' },
  { id: 'AG-4', time: 'Yesterday, 14:36', connection: 'WebMCP', customer: 'Jamie Hill', service: 'Nursery tour', outcome: 'Confirmed' },
  { id: 'AG-5', time: 'Yesterday, 11:10', connection: 'Remote MCP', customer: 'Jules White', service: 'Nursery tour', outcome: 'Confirmed' },
  { id: 'AG-6', time: 'Thu 14 Jan, 10:05', connection: 'WebMCP', customer: 'Chris Brown', service: 'Parent call', outcome: 'Cancelled' },
]

export const northfieldServices: DaymarkService[] = [
  { id: 'nf-consult', name: 'Studio consultation', duration: 30, location: 'Leeds', description: 'Talk through a project and next steps.', meetingType: 'In person', colour: '#279271', active: true, channels: { website: true, ai: true, staff: true } },
]

export function createWillowWorkspace(): WorkspaceData {
  return {
    id: 'ws-willow',
    slug: 'willow-nursery',
    name: 'Willow Nursery',
    city: 'Manchester',
    kind: 'nursery',
    profile: { name: 'Willow Nursery', location: 'Didsbury, Manchester', email: 'hello@willow.example', phone: '+44 161 496 0123', timezone: 'Europe/London', timeFormat: '24 hours' },
    services: willowServices.map(service => ({ ...service, channels: { ...service.channels } })),
    bookings: willowBookings.map(booking => ({ ...booking })),
    leads: willowLeads.map(lead => ({ ...lead })),
    availability: { ...defaultAvailability, daysOpen: [...defaultAvailability.daysOpen], calendarBusy: defaultAvailability.calendarBusy.map(item => ({ ...item })), dateOverrides: defaultAvailability.dateOverrides.map(item => ({ ...item })) },
    widget: { businessName: 'Willow Nursery', heading: 'Book an appointment', buttonText: 'Continue', accent: '#096550', showServiceDetails: true, showDaymarkBranding: true, config: defaultWidgetConfig() },
    calendar: { connected: true, lastSync: 'Today at 08:54' },
    crm: { connected: true, lastSync: 'Today at 08:54' },
    syncHistory: willowSync.map(item => ({ ...item })),
    agentLogs: willowLogs.map(item => ({ ...item })),
  }
}

export function createNorthfieldWorkspace(): WorkspaceData {
  return {
    id: 'ws-northfield',
    slug: 'northfield-studio',
    name: 'Northfield Studio',
    city: 'Leeds',
    kind: 'studio',
    profile: { name: 'Northfield Studio', location: 'Leeds', email: 'hello@northfield.example', phone: '+44 113 496 0100', timezone: 'Europe/London', timeFormat: '24 hours' },
    services: northfieldServices.map(service => ({ ...service, channels: { ...service.channels } })),
    bookings: [],
    leads: [
      { id: 'NF-1', name: 'Harper Quinn', email: 'harper@example.com', phone: '+44 7700 903001', created: DEMO_DATE, lastActivity: 'Today, 08:20', source: 'Website', status: 'New', service: 'Studio consultation', enquiry: 'Could we book a consultation next week?', crmSynced: false },
    ],
    availability: { ...defaultAvailability, daysOpen: [...defaultAvailability.daysOpen], calendarBusy: [], dateOverrides: [] },
    widget: { businessName: 'Northfield Studio', heading: 'Book a consultation', buttonText: 'Continue', accent: '#096550', showServiceDetails: true, showDaymarkBranding: true, config: defaultWidgetConfig({ heading: 'Book a consultation' }) },
    calendar: { connected: false, lastSync: 'Not connected' },
    crm: { connected: false, lastSync: 'Not connected' },
    syncHistory: [],
    agentLogs: [],
  }
}

export function createEmptyWorkspace(input: { name: string; location: string; serviceName: string; duration: number; meetingType: DaymarkService['meetingType']; daysOpen: boolean[]; openingTime: string; closingTime: string }): WorkspaceData {
  const slug = input.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
  return {
    id: `ws-${Date.now()}`,
    slug,
    name: input.name,
    city: input.location.split(',').at(-1)?.trim() || input.location,
    kind: 'studio',
    profile: { name: input.name, location: input.location, email: `hello@${slug}.example`, phone: '', timezone: 'Europe/London', timeFormat: '24 hours' },
    services: [{ id: `svc-${slug}`, name: input.serviceName, duration: input.duration, location: input.location, description: 'A first appointment for this workspace.', meetingType: input.meetingType, colour: '#279271', active: true, channels: { website: true, ai: true, staff: true } }],
    bookings: [],
    leads: [],
    availability: { ...defaultAvailability, daysOpen: [...input.daysOpen], openingTime: input.openingTime, closingTime: input.closingTime, calendarBusy: [], dateOverrides: [] },
    widget: { businessName: input.name, heading: 'Book an appointment', buttonText: 'Continue', accent: '#096550', showServiceDetails: true, showDaymarkBranding: true, config: defaultWidgetConfig() },
    calendar: { connected: false, lastSync: 'Not connected' },
    crm: { connected: false, lastSync: 'Not connected' },
    syncHistory: [],
    agentLogs: [],
  }
}
