'use client'

import * as React from 'react'
import {
  CHARLOTTE_BOOKING_ID,
  confirmLandingBooking,
  createLandingDemoState,
  findLeadForBooking,
  landingAvailableTimes,
  undoLandingBooking,
  weekOffsetForDate,
  type LandingChannel,
  type LandingDemoState,
} from '@/lib/landing-demo'
import type { Booking } from '@/lib/daymark-types'

type PreviewPage = 'overview' | 'bookings' | 'leads'

type LandingDemoContextValue = {
  state: LandingDemoState
  announce: (message: string) => void
  announcement: string
  confirmBooking: (input: { service: string; date: string; time: string; channel: LandingChannel }) => Booking | { error: string }
  undoBooking: (id: string) => void
  availableTimes: (date: string, serviceName: string) => string[]
  highlightedId: string | null
  setHighlightedId: (id: string | null) => void
  highlightedLeadId: string | null
  setHighlightedLeadId: (id: string | null) => void
  selectedDate: string
  setSelectedDate: (date: string) => void
  weekOffset: number
  setWeekOffset: (offset: number) => void
  previewPage: PreviewPage
  setPreviewPage: (page: PreviewPage) => void
  calendarView: 'list' | 'calendar'
  setCalendarView: (view: 'list' | 'calendar') => void
  filter: string | null
  setFilter: (filter: string | null) => void
  bookingFormKey: number
  resetBookingForm: () => void
  industryResetKey: number
  resetIndustryDemo: () => void
  widgetOpen: boolean
  setWidgetOpen: (open: boolean) => void
  openBookingId: string | null
  setOpenBookingId: (id: string | null) => void
  revealBooking: (id: string, options?: { open?: boolean }) => void
  revealLead: (leadId: string) => void
  revealCharlotteBooking: () => void
  revealCharlotteLead: () => void
}

const LandingDemoContext = React.createContext<LandingDemoContextValue | null>(null)

function scrollToId(id: string) {
  document.getElementById(id)?.scrollIntoView({
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    block: 'start',
  })
}

export function LandingDemoProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<LandingDemoState>(() => createLandingDemoState())
  const stateRef = React.useRef(state)
  stateRef.current = state
  const [announcement, setAnnouncement] = React.useState('')
  const [highlightedId, setHighlightedId] = React.useState<string | null>(null)
  const [highlightedLeadId, setHighlightedLeadId] = React.useState<string | null>(null)
  const [selectedDate, setSelectedDate] = React.useState('2027-01-19')
  const [weekOffset, setWeekOffset] = React.useState(0)
  const [previewPage, setPreviewPage] = React.useState<PreviewPage>('bookings')
  const [calendarView, setCalendarView] = React.useState<'list' | 'calendar'>('calendar')
  const [filter, setFilter] = React.useState<string | null>(null)
  const [bookingFormKey, setBookingFormKey] = React.useState(0)
  const [industryResetKey, setIndustryResetKey] = React.useState(0)
  const [widgetOpen, setWidgetOpen] = React.useState(false)
  const [openBookingId, setOpenBookingId] = React.useState<string | null>(null)
  const resetBookingForm = React.useCallback(() => setBookingFormKey(current => current + 1), [])
  const resetIndustryDemo = React.useCallback(() => setIndustryResetKey(current => current + 1), [])

  const announceTimer = React.useRef<number | null>(null)
  const announce = React.useCallback((message: string) => {
    setAnnouncement('')
    if (announceTimer.current) window.clearTimeout(announceTimer.current)
    announceTimer.current = window.setTimeout(() => setAnnouncement(message), 20)
  }, [])

  React.useEffect(() => () => {
    if (announceTimer.current) window.clearTimeout(announceTimer.current)
  }, [])

  const confirmBooking = React.useCallback((input: { service: string; date: string; time: string; channel: LandingChannel }) => {
    const result = confirmLandingBooking(stateRef.current, input)
    if ('error' in result) return result
    stateRef.current = result.state
    setState(result.state)
    announce('Demo booking confirmed.')
    return result.booking
  }, [announce])

  const undoBooking = React.useCallback((id: string) => {
    const next = undoLandingBooking(stateRef.current, id)
    stateRef.current = next
    setState(next)
    setHighlightedId(current => current === id ? null : current)
    setOpenBookingId(current => current === id ? null : current)
    announce('Demo booking removed.')
  }, [announce])

  const availableTimes = React.useCallback((date: string, serviceName: string) => landingAvailableTimes(stateRef.current, date, serviceName), [state])

  const revealBooking = React.useCallback((id: string, options?: { open?: boolean }) => {
    const booking = stateRef.current.bookings.find(item => item.id === id)
    if (!booking) return
    setFilter(null)
    setPreviewPage('bookings')
    setCalendarView('calendar')
    setWeekOffset(weekOffsetForDate(booking.date))
    setSelectedDate(booking.date)
    setHighlightedId(booking.id)
    setHighlightedLeadId(null)
    if (options?.open !== false) setOpenBookingId(booking.id)
    scrollToId('product')
    announce(`Showing ${booking.name}’s booking in the sample calendar.`)
  }, [announce])

  const revealLead = React.useCallback((leadId: string) => {
    const lead = stateRef.current.leads.find(item => item.id === leadId)
    if (!lead) return
    setFilter(null)
    setPreviewPage('leads')
    setHighlightedLeadId(lead.id)
    setHighlightedId(null)
    setOpenBookingId(null)
    scrollToId('product')
    announce(`Showing ${lead.name}’s record in the sample lead list.`)
  }, [announce])

  const revealCharlotteBooking = React.useCallback(() => {
    revealBooking(CHARLOTTE_BOOKING_ID)
  }, [revealBooking])

  const revealCharlotteLead = React.useCallback(() => {
    const booking = stateRef.current.bookings.find(item => item.id === CHARLOTTE_BOOKING_ID)
    const lead = booking ? findLeadForBooking(stateRef.current.leads, booking) : stateRef.current.leads.find(item => item.email.toLowerCase() === 'charlotte@example.com')
    if (lead) revealLead(lead.id)
  }, [revealLead])

  const value = React.useMemo(() => ({
    state,
    announce,
    announcement,
    confirmBooking,
    undoBooking,
    availableTimes,
    highlightedId,
    setHighlightedId,
    highlightedLeadId,
    setHighlightedLeadId,
    selectedDate,
    setSelectedDate,
    weekOffset,
    setWeekOffset,
    previewPage,
    setPreviewPage,
    calendarView,
    setCalendarView,
    filter,
    setFilter,
    bookingFormKey,
    resetBookingForm,
    industryResetKey,
    resetIndustryDemo,
    widgetOpen,
    setWidgetOpen,
    openBookingId,
    setOpenBookingId,
    revealBooking,
    revealLead,
    revealCharlotteBooking,
    revealCharlotteLead,
  }), [announce, announcement, availableTimes, bookingFormKey, calendarView, confirmBooking, filter, highlightedId, highlightedLeadId, industryResetKey, openBookingId, previewPage, resetBookingForm, resetIndustryDemo, revealBooking, revealCharlotteBooking, revealCharlotteLead, revealLead, selectedDate, state, undoBooking, weekOffset, widgetOpen])

  return <LandingDemoContext.Provider value={value}>{children}</LandingDemoContext.Provider>
}

export function useLandingDemo() {
  const value = React.useContext(LandingDemoContext)
  if (!value) throw new Error('useLandingDemo must be used within LandingDemoProvider')
  return value
}
