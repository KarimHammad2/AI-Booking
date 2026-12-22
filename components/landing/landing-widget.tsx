'use client'

import * as React from 'react'
import { PanelsTopLeft, Waypoints } from 'lucide-react'
import { LandingBooking } from '@/components/landing/landing-booking'
import { useLandingDemo } from '@/components/landing/landing-demo-provider'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import type { LandingChannel } from '@/lib/landing-demo'

export function LandingWidgetDialog() {
  const demo = useLandingDemo()
  const [channel, setChannel] = React.useState<LandingChannel>('web')

  React.useEffect(() => {
    if (demo.widgetOpen) setChannel('web')
  }, [demo.widgetOpen, demo.bookingFormKey])

  return (
    <Dialog open={demo.widgetOpen} onOpenChange={demo.setWidgetOpen}>
      <DialogContent className="dm-landing landing-widget-dialog max-w-[min(94vw,33rem)] rounded-[20px] p-6 sm:max-w-[33rem]" showCloseButton>
        <DialogHeader>
          <DialogTitle className="text-[22px] tracking-[-0.04em]">Nursery booking</DialogTitle>
          <DialogDescription>Both options use Willow Nursery’s sample calendar. No real appointment is made.</DialogDescription>
        </DialogHeader>
        <div className="landing-mode" role="group" aria-label="Choose a booking experience">
          <button type="button" aria-pressed={channel === 'ai'} onClick={() => setChannel('ai')}>
            <Waypoints className="size-4" strokeWidth={1.8} />
            AI agent
          </button>
          <button type="button" aria-pressed={channel === 'web'} onClick={() => setChannel('web')}>
            <PanelsTopLeft className="size-4" strokeWidth={1.8} />
            Website widget
          </button>
        </div>
        <LandingBooking key={`${demo.bookingFormKey}-${channel}`} channel={channel} onChannelChange={setChannel} />
        <p className="landing-widget-footnote">Both options use Willow Nursery’s sample calendar. No real appointment is made.</p>
      </DialogContent>
    </Dialog>
  )
}
