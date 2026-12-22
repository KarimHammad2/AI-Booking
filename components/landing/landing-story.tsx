'use client'

import { Check, Link2, Waypoints } from 'lucide-react'
import { WillowMark } from '@/components/brand'
import { useLandingDemo } from '@/components/landing/landing-demo-provider'

function CalendarMark() {
  return (
    <svg viewBox="0 0 42 42" width="28" height="28" aria-hidden="true">
      <rect x="3" y="3" width="36" height="36" rx="6" fill="#4285F4" />
      <path d="M32 10H10v22h22z" fill="#fff" />
      <path d="M32 10h7v22h-7z" fill="#FBBC04" />
      <path d="M10 32h22v7H10z" fill="#34A853" />
      <path d="M32 32h7l-7 7z" fill="#EA4335" />
      <path d="M32 39h7v-7z" fill="#fff" />
      <path d="M32 3h1a6 6 0 0 1 6 6v1h-7z" fill="#1967D2" />
      <text x="21" y="26.2" fill="#1967D2" textAnchor="middle" fontFamily="Arial,sans-serif" fontWeight="bold" fontSize="15">31</text>
    </svg>
  )
}

function HighLevelMark() {
  return (
    <svg width="28" height="26" viewBox="0 0 40 38" fill="none" aria-hidden="true">
      <path d="M3 32V21H0L7 12l7 9h-3v11Z" fill="#27A95F" />
      <path d="M16 32V12h-3l7-10 7 10h-3v20Z" fill="#F2B51C" />
      <path d="M29 32V18h-3l7-10 7 10h-3v14Z" fill="#348ADD" />
    </svg>
  )
}

export function LandingStory() {
  const demo = useLandingDemo()

  return (
    <div id="story" className="landing-proof-wrap">
      <section className="landing-proof" aria-label="Example of a parent booking a nursery tour">
        <div className="landing-proof-chat">
          <div className="landing-proof-header">
            <span className="landing-agent-mark"><Waypoints className="size-4" strokeWidth={1.8} /></span>
            <h2>Customer’s AI agent</h2>
          </div>
          <div className="landing-speech-list">
            <p className="landing-customer-says"><span className="sr-only">Charlotte asks </span>Can you book me a tour of Willow Nursery on Thursday morning?</p>
            <div className="landing-agent-says">
              <span className="landing-agent-mark"><Waypoints className="size-3.5" strokeWidth={1.8} /></span>
              <p><span className="sr-only">The AI agent replies </span>They have a 30-minute tour at <strong>09:30</strong>. Shall I book it?</p>
            </div>
            <p className="landing-customer-says"><span className="sr-only">Charlotte replies </span>Yes, that works for me.</p>
          </div>
        </div>
        <span className="landing-bridge" aria-hidden="true"><Link2 className="size-5" strokeWidth={2} /></span>
        <div className="landing-proof-business">
          <div className="landing-proof-header">
            <WillowMark className="size-8" />
            <h2>Willow Nursery</h2>
            <span className="landing-stamp"><Check className="size-3.5" strokeWidth={2.2} />Confirmed</span>
          </div>
          <div className="landing-proof-record">
            <div className="landing-proof-date"><span>JAN</span><strong>21</strong></div>
            <div>
              <h3>Nursery tour</h3>
              <p>Thursday, 09:30 – 10:00</p>
              <p>Charlotte Bell · Booked via AI agent</p>
            </div>
          </div>
          <div className="landing-proof-destinations">
            <button type="button" onClick={demo.revealCharlotteBooking} aria-label="View Charlotte Bell’s booking in the sample calendar">
              <CalendarMark />
              <b>Google Calendar</b>
              <span>View booking</span>
            </button>
            <button type="button" onClick={demo.revealCharlotteLead} aria-label="View Charlotte Bell’s record in the sample lead list">
              <HighLevelMark />
              <b>GoHighLevel</b>
              <span>View lead</span>
            </button>
          </div>
        </div>
      </section>
      <p className="landing-example-note">Example booking · Willow Nursery, Manchester</p>
    </div>
  )
}
