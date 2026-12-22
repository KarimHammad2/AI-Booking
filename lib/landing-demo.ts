import { fromMinutes, getAvailableTimes, slotIsAvailable } from '@/lib/availability'
import { createWillowWorkspace, willowServices } from '@/lib/daymark-seed'
import { DEMO_DATE, type Booking, type BookingSource, type Lead } from '@/lib/daymark-types'

export const LANDING_WEEK_START = '2027-01-18'
export const LANDING_TODAY = DEMO_DATE
export const LANDING_FRIDAY = '2027-01-22'
export const LANDING_THURSDAY = '2027-01-21'
export const LANDING_DEMO_DATES = ['2027-01-20', '2027-01-21', '2027-01-22'] as const
export const CHARLOTTE_BOOKING_ID = 'DM-1028'
export const CHARLOTTE_BELL = {
  name: 'Charlotte Bell',
  email: 'charlotte@example.com',
  phone: '+44 7700 900131',
}
export const ALEX_MORGAN = {
  name: 'Alex Morgan',
  email: 'alex.morgan@example.com',
  phone: '+44 7700 900200',
}

export type LandingChannel = 'web' | 'ai'

export type LandingDemoState = {
  bookings: Booking[]
  leads: Lead[]
  demoBookingIds: string[]
}

export type IndustryOffer = {
  name: string
  duration: number
  prompt: string
  followup: string
}

export type IndustryExample = {
  id: string
  label: string
  brand: string
  place: string
  icon: 'Sprout' | 'Stethoscope' | 'Scissors' | 'House' | 'BriefcaseBusiness' | 'Dumbbell'
  ink: string
  bg: string
  offers: IndustryOffer[]
  starts?: number[]
}

export const INDUSTRY_EXAMPLES: IndustryExample[] = [
  {
    id: 'nurseries',
    label: 'Nurseries',
    brand: 'Willow Nursery',
    place: 'Didsbury, Manchester',
    icon: 'Sprout',
    ink: '#216248',
    bg: '#e7f2e7',
    offers: [
      { name: 'Nursery tour', duration: 30, prompt: 'Can we have a look around Willow Nursery on {day}?', followup: 'The tour lasts 30 minutes.' },
      { name: 'Parent call', duration: 15, prompt: 'Can someone at Willow call me on {day} about fees?', followup: 'The call takes 15 minutes.' },
      { name: 'Settling-in visit', duration: 45, prompt: 'Can you arrange a settling-in visit for my child on {day}?', followup: 'The visit lasts 45 minutes.' },
    ],
  },
  {
    id: 'dental',
    label: 'Dental clinics',
    brand: 'Birch Dental',
    place: 'Chorlton, Manchester',
    icon: 'Stethoscope',
    ink: '#18617d',
    bg: '#dff1fa',
    offers: [
      { name: 'Dental check-up', duration: 30, prompt: 'Can you get me a check-up at Birch Dental on {day}?', followup: 'A check-up takes 30 minutes.' },
      { name: 'Hygienist visit', duration: 45, prompt: 'Does Birch Dental have a hygienist free on {day}?', followup: 'The hygienist has a 45-minute slot.' },
      { name: 'New patient consultation', duration: 60, prompt: 'I’m new to Birch Dental. Can you book my first visit for {day}?', followup: 'They allow an hour for new patients.' },
    ],
    starts: [540, 585, 660, 730, 810, 870, 960],
  },
  {
    id: 'beauty',
    label: 'Beauty salons',
    brand: 'Rose & Finch',
    place: 'Altrincham, Cheshire',
    icon: 'Scissors',
    ink: '#933c62',
    bg: '#fce5eb',
    offers: [
      { name: 'Cut and finish', duration: 45, prompt: 'Could I get a haircut at Rose & Finch on {day}?', followup: 'A cut and finish takes 45 minutes.' },
      { name: 'Blow-dry', duration: 30, prompt: 'Can you book me a blow-dry for {day}?', followup: 'Your blow-dry will take 30 minutes.' },
      { name: 'Colour consultation', duration: 20, prompt: 'Can I talk to a stylist about changing my hair colour on {day}?', followup: 'The colour consultation takes 20 minutes.' },
    ],
    starts: [570, 630, 690, 780, 840, 945, 1020],
  },
  {
    id: 'home',
    label: 'Home services',
    brand: 'Oak Home Care',
    place: 'Stockport, Greater Manchester',
    icon: 'House',
    ink: '#93500a',
    bg: '#feefd6',
    offers: [
      { name: 'Home repair visit', duration: 60, prompt: 'Can someone come out on {day} to fix a sticking door?', followup: 'They’ll allow an hour for the repair visit.' },
      { name: 'Boiler service', duration: 90, prompt: 'Can I get my boiler serviced on {day}?', followup: 'The service takes 90 minutes.' },
      { name: 'Site survey', duration: 45, prompt: 'Could someone come on {day} to measure up for the work?', followup: 'The survey takes 45 minutes.' },
    ],
    starts: [480, 555, 630, 780, 870, 960],
  },
  {
    id: 'consultants',
    label: 'Consultants',
    brand: 'Northfield Advisory',
    place: 'Online meeting',
    icon: 'BriefcaseBusiness',
    ink: '#5d489c',
    bg: '#ece8fb',
    offers: [
      { name: 'Discovery call', duration: 20, prompt: 'Can you set up an introductory call with Northfield on {day}?', followup: 'The first call takes 20 minutes.' },
      { name: 'Strategy session', duration: 60, prompt: 'Can you find an hour with Northfield on {day} to plan our launch?', followup: 'The session lasts an hour.' },
      { name: 'Project review', duration: 45, prompt: 'Can you book a project review with Northfield on {day}?', followup: 'The review takes 45 minutes.' },
    ],
    starts: [540, 600, 675, 780, 840, 900, 990],
  },
  {
    id: 'fitness',
    label: 'Fitness studios',
    brand: 'Grove Studio',
    place: 'Ancoats, Manchester',
    icon: 'Dumbbell',
    ink: '#1c685b',
    bg: '#daf2e9',
    offers: [
      { name: 'Personal training', duration: 60, prompt: 'Is there a trainer free at Grove Studio on {day}?', followup: 'You’ll have an hour with the trainer.' },
      { name: 'Pilates introduction', duration: 45, prompt: 'I’m new to Pilates. Can I try a session on {day}?', followup: 'The introductory session lasts 45 minutes.' },
      { name: 'Movement assessment', duration: 30, prompt: 'Can I book a movement assessment at Grove on {day}?', followup: 'The assessment takes 30 minutes.' },
    ],
    starts: [420, 480, 555, 660, 810, 1020, 1080],
  },
]

export type IndustryLocalBooking = {
  id: string
  sector: number
  date: string
  time: string
  duration: number
}

export function createLandingDemoState(): LandingDemoState {
  const workspace = createWillowWorkspace()
  return {
    bookings: workspace.bookings.map(booking => (
      booking.id === CHARLOTTE_BOOKING_ID
        ? { ...booking, date: LANDING_THURSDAY, time: '09:30', duration: 30, service: 'Nursery tour', source: 'AI agent' as const, status: 'Confirmed' as const }
        : { ...booking }
    )),
    leads: workspace.leads.map(lead => (
      lead.email.toLowerCase() === CHARLOTTE_BELL.email
        ? { ...lead, name: CHARLOTTE_BELL.name, phone: CHARLOTTE_BELL.phone, source: 'AI agent' as const, status: 'Booked' as const, service: 'Nursery tour', enquiry: 'Booked a nursery tour for Thursday at 09:30.' }
        : { ...lead }
    )),
    demoBookingIds: [],
  }
}

export function landingServices() {
  return willowServices.map(service => ({ ...service, channels: { ...service.channels } }))
}

export function sourceFromChannel(channel: LandingChannel): BookingSource {
  return channel === 'ai' ? 'AI agent' : 'Website'
}

export function landingAvailableTimes(state: LandingDemoState, date: string, serviceName: string) {
  const workspace = createWillowWorkspace()
  return getAvailableTimes({
    date,
    service: workspace.services.find(item => item.name === serviceName),
    settings: workspace.availability,
    bookings: state.bookings,
  })
}

export function landingSlotAvailable(state: LandingDemoState, date: string, serviceName: string, time: string) {
  const workspace = createWillowWorkspace()
  return slotIsAvailable({
    date,
    service: workspace.services.find(item => item.name === serviceName),
    settings: workspace.availability,
    bookings: state.bookings,
    time,
  })
}

export function industryAvailableTimes(
  sector: number,
  date: string,
  offerIndex: number,
  nurseryState: LandingDemoState,
  localBookings: IndustryLocalBooking[],
) {
  const industry = INDUSTRY_EXAMPLES[sector]
  const offer = industry?.offers[offerIndex]
  if (!industry || !offer) return []
  if (sector === 0) return landingAvailableTimes(nurseryState, date, offer.name)

  const dayIndex = LANDING_DEMO_DATES.indexOf(date as typeof LANDING_DEMO_DATES[number])
  if (dayIndex < 0 || !industry.starts) return []
  return industry.starts.flatMap((start, index) => {
    if ((index + sector + dayIndex + 2) % 6 === 0 || start + offer.duration > 19 * 60) return []
    const time = fromMinutes(start)
    const taken = localBookings.some(booking => {
      if (booking.sector !== sector || booking.date !== date) return false
      const bookingStart = booking.time
      return time < addClock(booking.time, booking.duration) && bookingStart < addClock(time, offer.duration)
    })
    return taken ? [] : [time]
  })
}

function addClock(time: string, duration: number) {
  const [hour, minute] = time.split(':').map(Number)
  return fromMinutes(hour * 60 + minute + duration)
}

export function preferredIndustryTime(sector: number, date: string, slots: string[]) {
  if (sector === 0 && date === LANDING_FRIDAY && slots.includes('10:30')) return '10:30'
  return slots[0] ?? null
}

export function visibleIndustryTimes(slots: string[], selected: string | null) {
  const visible = slots.slice(0, 4)
  if (selected && slots.includes(selected) && !visible.includes(selected)) {
    visible[3] = selected
    visible.sort()
  }
  return visible
}

function nextBookingId(bookings: Booking[]) {
  const highest = bookings.reduce((max, booking) => {
    const value = Number(booking.id.replace(/\D/g, ''))
    return Number.isFinite(value) ? Math.max(max, value) : max
  }, 1045)
  return `DM-${highest + 1}`
}

export function confirmLandingBooking(
  state: LandingDemoState,
  input: { service: string; date: string; time: string; channel: LandingChannel },
): { state: LandingDemoState; booking: Booking } | { error: string } {
  const service = landingServices().find(item => item.name === input.service)
  if (!service) return { error: 'Choose a service to continue.' }
  if (!landingSlotAvailable(state, input.date, input.service, input.time)) {
    return { error: 'That time is no longer available. Please choose another.' }
  }

  const source = sourceFromChannel(input.channel)
  const booking: Booking = {
    id: nextBookingId(state.bookings),
    name: ALEX_MORGAN.name,
    email: ALEX_MORGAN.email,
    phone: ALEX_MORGAN.phone,
    service: service.name,
    date: input.date,
    time: input.time,
    duration: service.duration,
    source,
    status: 'Confirmed',
    location: service.location,
    calendarSynced: true,
    crmSynced: true,
    createdAt: `${LANDING_TODAY}T09:00:00`,
  }

  const email = ALEX_MORGAN.email.toLowerCase()
  const existing = state.leads.find(lead => lead.email.toLowerCase() === email)
  const leads = existing
    ? state.leads.map(lead => lead.email.toLowerCase() === email
      ? { ...lead, name: ALEX_MORGAN.name, phone: ALEX_MORGAN.phone, source, status: 'Booked' as const, service: service.name, lastActivity: 'Today, 09:00', enquiry: `Booked a ${service.name.toLowerCase()}.` }
      : lead)
    : [{
        id: `LD-ALEX`,
        name: ALEX_MORGAN.name,
        email: ALEX_MORGAN.email,
        phone: ALEX_MORGAN.phone,
        created: LANDING_TODAY,
        lastActivity: 'Today, 09:00',
        source,
        status: 'Booked' as const,
        service: service.name,
        enquiry: `Booked a ${service.name.toLowerCase()}.`,
        crmSynced: true,
      }, ...state.leads]

  return {
    booking,
    state: {
      bookings: [booking, ...state.bookings],
      leads,
      demoBookingIds: [...state.demoBookingIds, booking.id],
    },
  }
}

export function undoLandingBooking(state: LandingDemoState, bookingId: string): LandingDemoState {
  if (!state.demoBookingIds.includes(bookingId)) return state
  const remainingDemo = state.demoBookingIds.filter(id => id !== bookingId)
  const bookings = state.bookings.filter(booking => booking.id !== bookingId)
  const stillHasAlex = bookings.some(booking => booking.email.toLowerCase() === ALEX_MORGAN.email && booking.status === 'Confirmed' && state.demoBookingIds.includes(booking.id) && booking.id !== bookingId)
  const original = createLandingDemoState()
  const originalAlex = original.leads.find(lead => lead.email.toLowerCase() === ALEX_MORGAN.email)
  let leads = state.leads
  if (!stillHasAlex) {
    leads = originalAlex
      ? state.leads.map(lead => lead.email.toLowerCase() === ALEX_MORGAN.email ? { ...originalAlex } : lead)
      : state.leads.filter(lead => lead.email.toLowerCase() !== ALEX_MORGAN.email)
  }
  return { bookings, leads, demoBookingIds: remainingDemo }
}

export function weekDates(weekOffset: number) {
  const start = new Date(`${LANDING_WEEK_START}T12:00:00`)
  start.setDate(start.getDate() + weekOffset * 7)
  return Array.from({ length: 5 }, (_, index) => {
    const day = new Date(start)
    day.setDate(start.getDate() + index)
    return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`
  })
}

export function weekOffsetForDate(date: string) {
  const start = new Date(`${LANDING_WEEK_START}T12:00:00`)
  const target = new Date(`${date}T12:00:00`)
  const diff = Math.round((target.getTime() - start.getTime()) / 86400000)
  return Math.max(-1, Math.min(1, Math.floor(diff / 7)))
}

export function weekdayName(date: string) {
  return new Date(`${date}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long' })
}

export function findLeadForBooking(leads: Lead[], booking: Booking) {
  return leads.find(lead => lead.email.toLowerCase() === booking.email.toLowerCase()) ?? null
}
