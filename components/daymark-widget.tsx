'use client'

import * as React from 'react'
import Link from 'next/link'
import { DaymarkMark } from '@/components/brand'
import { BookingView, type BookingSlot } from '@/components/booking-view'
import { useDaymark } from '@/lib/daymark-store'
import { defaultWidgetConfig, normalizeWidgetConfig, validateAnswers } from '@/lib/widget-config'

export default function DaymarkWidget({ slug = 'willow-nursery', embed = false }: { slug?: string; embed?: boolean }) {
  const { workspaces, switchWorkspace, workspace, serviceList, widgetSettings, getAvailableTimes, addBooking } = useDaymark()
  const match = workspaces.find(item => item.slug === slug)
  React.useEffect(() => { if (match && match.id !== workspace.id) switchWorkspace(match.id) }, [match, switchWorkspace, workspace.id])

  const services = serviceList.filter(service => service.active && service.channels.website).map(service => ({
    id: service.id,
    name: service.name,
    duration: service.duration,
    description: service.description,
    location: service.location,
    meetingType: service.meetingType,
    colour: service.colour,
  }))

  const loadSlots = React.useCallback(async (serviceId: string, from: string, to: string) => {
    const service = services.find(item => item.id === serviceId)
    if (!service) return []
    const slots: BookingSlot[] = []
    const start = new Date(`${from}T12:00:00`)
    const end = new Date(`${to}T12:00:00`)
    for (let cursor = new Date(start); cursor <= end; cursor.setDate(cursor.getDate() + 1)) {
      const date = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(cursor.getDate()).padStart(2, '0')}`
      for (const time of getAvailableTimes(date, service.name)) {
        slots.push({ start: `${date}T${time}:00`, local_date: date, local_time: time })
      }
    }
    return slots
  }, [getAvailableTimes, services])

  if (!match) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-8 sm:px-6">
        <div className="max-w-md rounded-[18px] border border-border bg-white p-5 text-center sm:p-8">
          <DaymarkMark className="mx-auto size-10" />
          <h1 className="mt-4 text-2xl font-semibold">This booking page is not available</h1>
          <p className="mt-2 text-sm text-muted-foreground">Check the link, or open the Willow Nursery demo booking page.</p>
          <Link href="/book/willow-nursery" className="mt-5 inline-flex min-h-11 items-center font-semibold text-primary">Open Willow Nursery booking</Link>
        </div>
      </main>
    )
  }

  if (match.id !== workspace.id) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-background px-6">
        <p className="text-sm text-muted-foreground">Loading booking page…</p>
      </main>
    )
  }

  const config = normalizeWidgetConfig(widgetSettings.config ?? defaultWidgetConfig({
    heading: widgetSettings.heading,
    button_label: widgetSettings.buttonText,
    accent: widgetSettings.accent,
    show_service_details: widgetSettings.showServiceDetails,
    show_branding: widgetSettings.showDaymarkBranding,
  }))

  return (
    <BookingView
      business={{ name: widgetSettings.businessName, timezone: workspace.profile.timezone, timeFormat: workspace.profile.timeFormat, location: workspace.profile.location, kind: workspace.kind, logoUrl: workspace.logoUrl }}
      config={config}
      services={services}
      embed={embed}
      demoLabel
      loadSlots={loadSlots}
      confirmBooking={async input => {
        const checked = validateAnswers(config, input.answers)
        const booking = await addBooking({ name: input.name, email: input.email, phone: input.phone, service: input.service.name, date: input.date, time: input.time, duration: input.service.duration, source: 'Website', location: input.service.location, answers: checked.ok ? checked.answers : undefined }, 'Website')
        return { id: booking.id, service: booking.service, date: booking.date, time: booking.time, duration: booking.duration, location: booking.location }
      }}
    />
  )
}
