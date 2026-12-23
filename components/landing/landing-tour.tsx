'use client'

import * as React from 'react'
import Link from 'next/link'
import { DaymarkMark } from '@/components/brand'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'

export function LandingTour({ open, onOpenChange, signedIn = false }: { open: boolean; onOpenChange: (open: boolean) => void; signedIn?: boolean }) {
  const videoRef = React.useRef<HTMLVideoElement>(null)
  const [reduced, setReduced] = React.useState(false)

  React.useEffect(() => {
    setReduced(window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  }, [])

  React.useEffect(() => {
    const video = videoRef.current
    if (!video) return
    if (!open) {
      video.pause()
      video.currentTime = 0
      return
    }
    if (reduced) return
    const play = () => {
      void video.play().catch(() => {})
    }
    if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) play()
    else video.addEventListener('loadeddata', play, { once: true })
    return () => video.removeEventListener('loadeddata', play)
  }, [open, reduced])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="dm-landing landing-demo-dialog max-w-[min(96vw,68rem)] rounded-[20px] p-4 sm:max-w-[68rem] sm:p-5" showCloseButton>
        <DialogHeader>
          <div className="flex items-center gap-2 pr-10">
            <DaymarkMark className="size-6" />
            <span className="font-bold tracking-[-0.06em]">Daymark</span>
          </div>
          <DialogTitle className="sr-only">Watch demo</DialogTitle>
          <DialogDescription className="sr-only">A Daymark demo showing how a customer books with Willow Nursery through an AI agent.</DialogDescription>
        </DialogHeader>
        {open ? (
          <video
            ref={videoRef}
            className="landing-demo-video"
            autoPlay={!reduced}
            controls
            playsInline
            preload="metadata"
            poster="/demo/daymark-demo-us.jpg"
            width={1920}
            height={1080}
          >
            <source src="/demo/daymark-demo-us.mp4" type="video/mp4" />
            <track kind="captions" src="/demo/daymark-demo-us.vtt" srcLang="en" label="English" default />
            Your browser does not support the video tag.
          </video>
        ) : null}
        <div className="flex justify-end">
          <Link href={signedIn ? '/dashboard' : '/create-account'} className="landing-cta primary h-11 min-h-11 px-4 text-[14px]">{signedIn ? 'Dashboard' : 'Sign up'}</Link>
        </div>
      </DialogContent>
    </Dialog>
  )
}
