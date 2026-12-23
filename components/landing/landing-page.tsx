'use client'

import * as React from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { Menu, Play, X } from 'lucide-react'
import { DaymarkMark } from '@/components/brand'
import { LandingDemoProvider, useLandingDemo } from '@/components/landing/landing-demo-provider'
import { LandingFeatures } from '@/components/landing/landing-features'
import { LandingIndustries } from '@/components/landing/landing-industries'
import { LandingPreview } from '@/components/landing/landing-preview'
import { LandingStory } from '@/components/landing/landing-story'
import { LandingTour } from '@/components/landing/landing-tour'
import { LandingWidgetDialog } from '@/components/landing/landing-widget'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'

const faqs = [
  { id: 'agent', q: 'Whose AI agent makes the booking?', a: 'Your customer uses their own compatible AI agent. It checks the services and times you offer through Daymark, then asks the customer to confirm before it books.' },
  { id: 'setup', q: 'How do I set this up on my website?', a: 'Connect Google Calendar and GoHighLevel, add your services and set your hours. Then add the Daymark script to your existing website. Visitors can also book directly through the embedded widget.' },
  { id: 'agents', q: 'Which AI agents can book with me?', a: 'An agent needs a compatible connection to Daymark. Options include a REST API, remote MCP or WebMCP in supported browsers. Support depends on the agent and its setup.' },
  { id: 'hours', q: 'Can an agent book outside my working hours?', a: 'No. Your working hours, breaks and existing calendar events determine which times are available. The website widget uses the same rules.' },
  { id: 'taken', q: 'What if someone takes the same time first?', a: 'Daymark checks the time again at confirmation. If it’s gone, the customer can choose another available time.' },
  { id: 'demo', q: 'Does the demo create a real booking?', a: 'No. The examples use fictional businesses and sample contacts. Changes stay on this page. Refresh it to restore the original bookings.' },
]

const navLinks = [
  ['#story', 'How it works'],
  ['#features', 'Features'],
  ['#industries', 'Industries'],
  ['#product', 'Dashboard'],
  ['#integrations', 'Integrations'],
  ['#faq', 'FAQ'],
] as const

function CalendarMark() {
  return (
    <svg viewBox="0 0 42 42" width="32" height="32" aria-hidden="true">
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
    <svg width="32" height="30" viewBox="0 0 40 38" fill="none" aria-hidden="true">
      <path d="M3 32V21H0L7 12l7 9h-3v11Z" fill="#27A95F" />
      <path d="M16 32V12h-3l7-10 7 10h-3v20Z" fill="#F2B51C" />
      <path d="M29 32V18h-3l7-10 7 10h-3v14Z" fill="#348ADD" />
    </svg>
  )
}

function LandingExperience({ signedIn }: { signedIn: boolean }) {
  const demo = useLandingDemo()
  const [menuOpen, setMenuOpen] = React.useState(false)
  const [tourOpen, setTourOpen] = React.useState(false)
  const accountHref = signedIn ? '/dashboard' : '/create-account'
  const accountLabel = signedIn ? 'Dashboard' : 'Sign up'

  React.useEffect(() => {
    if (!menuOpen) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menuOpen])

  return (
    <div className="dm-landing" id="top">
      <a className="landing-skip" href="#main">Skip to content</a>
      <div className="sr-only" role="status" aria-live="polite">{demo.announcement}</div>
      <main id="main">
        <section className="landing-hero" aria-labelledby="headline">
          <div className="landing-meadow" aria-hidden="true">
            <Image src="/brand/daymark-meadow.webp" alt="" fill priority fetchPriority="high" sizes="100vw" />
          </div>
          <header className="landing-nav">
            <a className="landing-wordmark" href="#top" aria-label="Daymark home">
              <DaymarkMark className="size-8" />
              Daymark
            </a>
            <nav id="landing-links" className={menuOpen ? 'open' : ''} aria-label="Main">
              {navLinks.map(([href, label]) => (
                <a key={href} href={href} onClick={() => setMenuOpen(false)}>{label}</a>
              ))}
            </nav>
            <div className="flex items-center gap-2">
              <Link href={accountHref} className="landing-cta primary landing-nav-cta">{accountLabel}</Link>
              <button type="button" className="landing-menu" aria-controls="landing-links" aria-expanded={menuOpen} aria-label={menuOpen ? 'Close menu' : 'Open menu'} onClick={() => setMenuOpen(open => !open)}>
                {menuOpen ? <X className="size-5" strokeWidth={1.8} /> : <Menu className="size-5" strokeWidth={1.8} />}
              </button>
            </div>
          </header>
          <div className="landing-hero-copy">
            <h1 id="headline" className="landing-display">
              Let AI agents book
              <br />
              <span className="landing-italic">with your business.</span>
            </h1>
            <p>
              Daymark connects your website to AI agents. Customers can check your availability and confirm a booking in the same conversation.
            </p>
            <div className="landing-hero-actions">
              <Link href={accountHref} className="landing-cta primary">{accountLabel}</Link>
              <button type="button" className="landing-cta secondary" onClick={() => setTourOpen(true)}>
                <Play className="play-icon" strokeWidth={1.8} />
                Watch demo
              </button>
            </div>
          </div>
          <LandingStory />
        </section>

        <LandingFeatures />
        <LandingIndustries />

        <section className="landing-dashboard" id="product" aria-labelledby="team-heading">
          <header className="landing-intro">
            <p className="landing-kicker">Dashboard</p>
            <h2 id="team-heading" className="landing-display">
              See who booked <span className="landing-italic">through AI.</span>
            </h2>
            <p>Open an appointment to see how the customer booked. In Leads, your team can see which service they chose.</p>
          </header>
          <div className="landing-preview-wrap">
            <LandingPreview />
          </div>
          <p className="landing-example-note">Willow Nursery · Sample calendar and leads</p>
        </section>

        <section className="landing-integrations" id="integrations" aria-labelledby="sync-heading">
          <div className="landing-inner landing-split">
            <div>
              <p className="landing-kicker">Integrations</p>
              <h2 id="sync-heading" className="landing-display">
                What happens
                <br />
                <span className="landing-italic">after they say yes?</span>
              </h2>
              <p className="landing-support">When Charlotte books her tour, the nursery gets the details it needs to prepare for her visit.</p>
            </div>
            <div>
              <article className="landing-flow flex gap-5">
                <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-white">
                  <CalendarMark />
                </span>
                <div>
                  <h3 className="text-[22px] font-semibold">Google Calendar</h3>
                  <p className="mt-1 max-w-sm leading-7">The tour goes into the nursery’s calendar. The 09:30 slot is now taken, whether the next parent books online or through an agent.</p>
                </div>
              </article>
              <article className="landing-flow flex gap-5">
                <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-white">
                  <HighLevelMark />
                </span>
                <div>
                  <h3 className="text-[22px] font-semibold">GoHighLevel</h3>
                  <p className="mt-1 max-w-sm leading-7">Charlotte’s contact record shows her tour time and how she booked. The team can follow up with directions or answer questions.</p>
                </div>
              </article>
            </div>
          </div>
        </section>

        <section className="landing-inner landing-faq" id="faq" aria-labelledby="questions">
          <div>
            <p className="landing-kicker">FAQ</p>
            <h2 id="questions" className="landing-display">Questions about <span className="landing-italic">AI bookings.</span></h2>
          </div>
          <Accordion defaultValue={['agent']}>
            {faqs.map(item => (
              <AccordionItem key={item.id} value={item.id}>
                <AccordionTrigger>{item.q}</AccordionTrigger>
                <AccordionContent>{item.a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>

        <section className="landing-close" aria-labelledby="closing-title">
          <h2 id="closing-title" className="landing-display relative z-10 text-[clamp(36px,5vw,64px)]">Sign up and start <span className="landing-italic">taking bookings.</span></h2>
          <Link href={accountHref} className="landing-cta primary relative z-10">{accountLabel}</Link>
        </section>
      </main>
      <footer className="landing-footer">
        <div className="landing-inner">
          <a className="landing-wordmark" href="#top" aria-label="Daymark home">
            <DaymarkMark className="size-7" />
            Daymark
          </a>
          <nav aria-label="Footer">
            {navLinks.map(([href, label]) => (
              <a key={href} href={href}>{label}</a>
            ))}
          </nav>
          <small className="text-[#60716c]">© 2026 Daymark</small>
        </div>
      </footer>
      <LandingTour open={tourOpen} onOpenChange={setTourOpen} signedIn={signedIn} />
      <LandingWidgetDialog />
    </div>
  )
}

export function LandingPage({ signedIn = false }: { signedIn?: boolean }) {
  return (
    <LandingDemoProvider>
      <LandingExperience signedIn={signedIn} />
    </LandingDemoProvider>
  )
}
