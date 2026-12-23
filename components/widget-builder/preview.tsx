'use client'

import * as React from 'react'
import { Monitor, Smartphone } from 'lucide-react'
import { BookingView, type PreviewStage } from '@/components/booking-view'
import LiveBookingWidget from '@/components/live-booking-widget'
import { useDaymark } from '@/lib/daymark-store'
import type { WidgetConfig } from '@/lib/widget-config'

const widths = { Desktop: 960, Mobile: 390 } as const

/** Renders the booking page at its real width, then scales it to fit, so the preview matches what customers see. */
function ScaledFrame({ width, children }: { width: number; children: React.ReactNode }) {
  const outer = React.useRef<HTMLDivElement>(null)
  const inner = React.useRef<HTMLDivElement>(null)
  const [size, setSize] = React.useState({ available: 0, height: 0 })
  React.useEffect(() => {
    if (!outer.current || !inner.current) return
    const measure = () => setSize({ available: outer.current?.clientWidth ?? 0, height: inner.current?.offsetHeight ?? 0 })
    const observer = new ResizeObserver(measure)
    observer.observe(outer.current)
    observer.observe(inner.current)
    return () => observer.disconnect()
  }, [])
  const scale = size.available ? Math.min(1, size.available / width) : 1
  return (
    <div ref={outer} className="relative w-full overflow-hidden" style={{ height: size.height * scale || 480 }}>
      <div ref={inner} className="absolute top-0" style={{ width, left: Math.max(0, (size.available - width * scale) / 2), transform: `scale(${scale})`, transformOrigin: 'top left', visibility: size.available ? 'visible' : 'hidden' }}>{children}</div>
    </div>
  )
}

export function WidgetPreview({ draft, stage, caption }: { draft: WidgetConfig; stage: PreviewStage; caption: string }) {
  const { workspace, live, serviceList, getAvailableTimes } = useDaymark()
  const [device, setDevice] = React.useState<keyof typeof widths>('Desktop')
  React.useEffect(() => {
    if (window.matchMedia('(max-width: 1023px)').matches) setDevice('Mobile')
  }, [])
  const services = serviceList.filter(service => service.active && service.channels.website)
  return (
    <section aria-label="Live preview" className="min-w-0 self-start lg:sticky lg:top-[88px]">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div><h2 className="text-sm font-semibold">Live preview</h2><p className="text-xs text-muted-foreground">{caption}</p></div>
        <div role="group" aria-label="Preview size" className="flex rounded-[10px] bg-[#E9EEEB] p-1">
          {([['Desktop', Monitor], ['Mobile', Smartphone]] as const).map(([name, Icon]) => (
            <button key={name} type="button" aria-label={name} aria-pressed={device === name} onClick={() => setDevice(name)} className={`flex min-h-11 items-center gap-1.5 rounded-[7px] px-3 text-sm sm:h-8 sm:min-h-8 ${device === name ? 'bg-white font-medium shadow-sm' : 'text-muted-foreground'}`}><Icon className="size-4" strokeWidth={1.8} /><span className="hidden sm:inline">{name}</span></button>
          ))}
        </div>
      </div>
      <div className={`overflow-hidden rounded-2xl border ${device === 'Mobile' ? 'mx-auto max-w-[390px]' : ''}`} style={{ background: draft.pageBackground }}>
        <ScaledFrame width={widths[device]}>
          {live ? <LiveBookingWidget slug={workspace.slug} embed preview previewConfig={draft} stage={stage} /> : (
            <BookingView
              business={{ name: workspace.name, timezone: workspace.profile.timezone, timeFormat: workspace.profile.timeFormat, location: workspace.profile.location, kind: workspace.kind, logoUrl: workspace.logoUrl }}
              config={draft}
              services={services.map(service => ({ id: service.id, name: service.name, duration: service.duration, description: service.description, location: service.location, meetingType: service.meetingType, colour: service.colour }))}
              preview
              embed
              stage={stage}
              loadSlots={async (serviceId, from, to) => {
                const service = services.find(item => item.id === serviceId)
                if (!service) return []
                const slots = []
                const end = new Date(`${to}T12:00:00`)
                for (const cursor = new Date(`${from}T12:00:00`); cursor <= end; cursor.setDate(cursor.getDate() + 1)) {
                  const date = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(cursor.getDate()).padStart(2, '0')}`
                  for (const time of getAvailableTimes(date, service.name)) slots.push({ start: `${date}T${time}:00`, local_date: date, local_time: time })
                }
                return slots
              }}
              confirmBooking={async input => ({ id: 'PREVIEW', service: input.service.name, date: input.date, time: input.time, duration: input.service.duration, location: input.service.location })}
            />
          )}
        </ScaledFrame>
      </div>
    </section>
  )
}
