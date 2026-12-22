'use client'

import { CalendarSync, ChartColumn, Check, Clock3, Coffee, PanelsTopLeft, UsersRound, Waypoints } from 'lucide-react'
import { DaymarkMark } from '@/components/brand'
import { useLandingDemo } from '@/components/landing/landing-demo-provider'
import { weekDates } from '@/lib/landing-demo'

function CalendarMark() {
  return (
    <svg viewBox="0 0 42 42" width="34" height="34" aria-hidden="true">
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

export function LandingFeatures() {
  const demo = useLandingDemo()
  const dates = weekDates(0)
  const weekBookings = demo.state.bookings.filter(booking => booking.status === 'Confirmed' && dates.includes(booking.date))
  const website = weekBookings.filter(booking => booking.source === 'Website').length
  const ai = weekBookings.filter(booking => booking.source === 'AI agent').length
  const total = weekBookings.length
  const pct = total ? Math.round((website / total) * 100) : 0

  return (
    <section id="features" className="landing-features" aria-labelledby="features-title">
      <header className="landing-intro">
        <p className="landing-kicker">Features</p>
        <h2 id="features-title" className="landing-display">
          You decide what
          <br />
          <span className="landing-italic">AI agents can book.</span>
        </h2>
      </header>
      <div className="landing-feature-grid">
        <article className="landing-feature-card">
          <div className="landing-feature-scene landing-feature-chat" aria-hidden="true">
            <div className="landing-feature-message">
              <p>Can I tour the nursery?</p>
              <div><span><Waypoints className="size-3.5" strokeWidth={1.8} /></span>Yes, tours take 30 minutes.</div>
            </div>
          </div>
          <div className="landing-feature-caption">
            <h3><Waypoints className="size-4" strokeWidth={1.8} /> Bookable services</h3>
            <p>Choose which services an agent can offer and how long each appointment takes.</p>
          </div>
        </article>
        <article className="landing-feature-card">
          <div className="landing-feature-scene landing-feature-widget" aria-hidden="true">
            <div className="landing-feature-browser">
              <div className="landing-feature-browser-bar" />
              <div className="landing-feature-widget-head"><b>Nursery tour</b><span>30 min</span></div>
              <div className="landing-feature-times"><span>10:00</span><span>10:30</span><span>11:30</span></div>
            </div>
          </div>
          <div className="landing-feature-caption">
            <h3><PanelsTopLeft className="size-4" strokeWidth={1.8} /> Website widget</h3>
            <p>Let visitors book directly on your site using the same services and available times.</p>
          </div>
        </article>
        <article className="landing-feature-card">
          <div className="landing-feature-scene landing-feature-hours" aria-hidden="true">
            <div className="landing-feature-hours-box">
              <div><b>Friday</b><span>09:00 – 17:00</span></div>
              <div className="landing-feature-track"><span /><i /><span /></div>
              <div className="landing-feature-break"><Coffee className="size-3.5" strokeWidth={1.8} /> Lunch break <span>12:00 – 13:00</span></div>
            </div>
          </div>
          <div className="landing-feature-caption">
            <h3><Clock3 className="size-4" strokeWidth={1.8} /> Booking hours</h3>
            <p>Set working hours and breaks so agents only offer times that suit your team.</p>
          </div>
        </article>
        <article className="landing-feature-card">
          <div className="landing-feature-scene landing-feature-leads" aria-hidden="true">
            <div className="landing-feature-contacts">
              <div><i>AM</i><b>Alex Morgan</b><span>Booked</span></div>
              <div><i>ST</i><b>Sam Taylor</b><span>Enquiry</span></div>
            </div>
          </div>
          <div className="landing-feature-caption">
            <h3><UsersRound className="size-4" strokeWidth={1.8} /> Lead capture</h3>
            <p>Send the customer’s contact details and chosen service to GoHighLevel for follow-up.</p>
          </div>
        </article>
        <article className="landing-feature-card">
          <div className="landing-feature-scene landing-feature-cal" aria-hidden="true">
            <div className="landing-feature-sync">
              <span><DaymarkMark className="size-8" /></span>
              <i><Check className="size-3.5" strokeWidth={2.4} /></i>
              <span><CalendarMark /></span>
            </div>
          </div>
          <div className="landing-feature-caption">
            <h3><CalendarSync className="size-4" strokeWidth={1.8} /> Calendar checks</h3>
            <p>Daymark checks Google Calendar for conflicts before offering a time to an agent.</p>
          </div>
        </article>
        <article className="landing-feature-card">
          <div className="landing-feature-scene landing-feature-insights">
            <div className="landing-feature-chart" aria-label="Sample bookings by channel">
              <div className="landing-feature-ring" style={{ ['--pct' as string]: `${pct}%` }} aria-hidden="true">
                <div><b>{total}</b><span>bookings</span></div>
              </div>
              <div className="landing-feature-legend">
                <b>18–22 Jan</b>
                <div><i />Website <strong>{website}</strong></div>
                <div><i />AI agent <strong>{ai}</strong></div>
              </div>
            </div>
          </div>
          <div className="landing-feature-caption">
            <h3><ChartColumn className="size-4" strokeWidth={1.8} /> Booking sources</h3>
            <p>Compare the number of bookings from AI agents with those from your website.</p>
          </div>
        </article>
      </div>
    </section>
  )
}
