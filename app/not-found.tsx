import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, CalendarX2 } from 'lucide-react'
import { DaymarkMark } from '@/components/brand'

export const metadata: Metadata = {
  title: 'Page not found · Daymark',
  description: 'This Daymark page could not be found. Return home, sign in, or open a booking page.',
}

const week = [
  { day: 'Mon', date: '21', slots: ['09:30', '11:00'] },
  { day: 'Tue', date: '22', slots: ['10:00'] },
  { day: 'Wed', date: '23', slots: ['09:00', '14:30'] },
  { day: 'Thu', date: '24', slots: ['11:30'] },
  { day: 'Fri', date: '25', slots: ['09:30', '15:00'] },
] as const

const destinations = [
  { href: '/create-account', label: 'Create an account' },
  { href: '/book', label: 'Book a visit' },
  { href: '/dashboard', label: 'Open dashboard' },
] as const

function EmptyWeekCard() {
  return (
    <div className="panel w-full overflow-hidden text-left shadow-[0_18px_40px_#14372a12]">
      <div className="flex items-center justify-between gap-3 border-b bg-[#F8FBFA] px-4 py-3">
        <div>
          <p className="text-[13px] font-semibold tracking-[-0.3px]">This week</p>
          <p className="text-[12px] text-muted-foreground">No matching page</p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-soft px-2.5 py-1 text-[11px] font-semibold text-primary">
          <CalendarX2 className="size-3.5" strokeWidth={1.8} aria-hidden="true" />
          404
        </span>
      </div>
      <div className="grid grid-cols-5 gap-1.5 p-3 sm:gap-2 sm:p-4">
        {week.map(column => (
          <div key={column.day} className="min-w-0">
            <p className="text-center text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">{column.day}</p>
            <p className="num mt-0.5 text-center text-[13px] font-semibold">{column.date}</p>
            <div className="mt-2 flex flex-col gap-1.5">
              {column.day === 'Wed' ? (
                <div className="flex min-h-[48px] items-center justify-center rounded-[9px] border border-dashed border-[#B7C9C2] bg-[#F6F8F7] px-1 text-center text-[10px] font-medium leading-tight text-muted-foreground sm:min-h-[52px]">
                  Empty
                </div>
              ) : (
                column.slots.map(slot => (
                  <div key={slot} className="num rounded-[8px] bg-soft px-1 py-1.5 text-center text-[10px] font-semibold text-primary sm:text-[11px]">
                    {slot}
                  </div>
                ))
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function NotFound() {
  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-hidden bg-[#E7F6F1] text-foreground">
      <a
        href="#main"
        className="absolute left-4 top-3 z-20 -translate-y-[140%] rounded-[10px] bg-white px-3.5 py-2.5 text-sm font-semibold shadow-sm focus:translate-y-0"
      >
        Skip to content
      </a>

      <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
        <div className="absolute inset-0 bg-[#E7F6F1]" />
        <div className="absolute inset-x-0 top-0 h-[78%] bg-[url('/brand/daymark-meadow.webp')] bg-cover bg-top opacity-80" />
        <div className="absolute inset-0 bg-gradient-to-b from-white/15 via-[#F6F8F7]/40 to-[#F6F8F7]" />
      </div>

      <header className="relative z-10 mx-auto w-[min(1180px,calc(100%-32px))] pt-4 sm:w-[min(1180px,calc(100%-40px))] sm:pt-6">
        <div className="flex min-h-[60px] items-center justify-between gap-3 rounded-[20px] border border-white/80 bg-white/92 px-3.5 py-2 shadow-[0_5px_25px_#0e493207,0_1px_3px_#0e49320b] backdrop-blur-[16px] sm:min-h-[72px] sm:px-[22px] sm:py-2.5">
          <Link href="/" className="inline-flex items-center gap-2 text-[22px] font-bold tracking-[-1.24px] text-[#102f26] sm:text-[24px]" aria-label="Daymark home">
            <DaymarkMark className="size-8" />
            Daymark
          </Link>
          <div className="flex items-center gap-2">
            <Link href="/sign-in" className="dm-action secondary compact sm:h-10 sm:px-4 sm:text-[13.5px]">Sign in</Link>
            <Link href="/create-account" className="dm-action compact sm:h-10 sm:px-4 sm:text-[13.5px]">Sign up</Link>
          </div>
        </div>
      </header>

      <main id="main" className="relative z-10 mx-auto flex w-[min(1040px,calc(100%-32px))] flex-1 flex-col justify-center py-8 sm:py-12">
        <div className="rounded-[28px] border border-white/80 bg-white/90 p-5 shadow-[0_18px_50px_#14372a14] backdrop-blur-[18px] sm:p-8 lg:p-10">
          <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)] lg:gap-14">
            <EmptyWeekCard />

            <div className="text-center lg:text-left">
              <p className="text-[13px] font-semibold uppercase tracking-[0.14em] text-primary">Error 404</p>
              <h1 className="mt-3 text-[30px] font-[650] leading-[1.08] tracking-[-1.3px] text-[#112F27] sm:text-[42px] sm:tracking-[-1.8px]">
                This page isn’t on the calendar
              </h1>
              <p className="mx-auto mt-4 max-w-[42ch] text-[15px] leading-[1.6] text-[#365249] sm:text-[16px] lg:mx-0">
                The address may be mistyped, or the page may have moved. Choose a place below to get back to Daymark.
              </p>

              <div className="mt-7 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center lg:justify-start">
                <Link href="/" className="dm-action h-12 px-5 text-[15px] sm:min-w-[168px]">
                  Back to home
                  <ArrowRight aria-hidden="true" />
                </Link>
                <Link href="/sign-in" className="dm-action secondary h-12 px-5 text-[15px] sm:min-w-[148px]">
                  Sign in
                </Link>
              </div>

              <nav aria-label="Helpful pages" className="mt-7">
                <p className="text-[13px] text-muted-foreground">Or go to</p>
                <ul className="mt-3 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 lg:justify-start">
                  {destinations.map(item => (
                    <li key={item.href}>
                      <Link href={item.href} className="text-[14px] font-semibold text-primary underline-offset-4 hover:underline">
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            </div>
          </div>
        </div>
      </main>

      <footer className="relative z-10 px-4 pb-5 pt-2 text-center text-[12px] text-[#365249] sm:pb-6">
        © 2026 Daymark
      </footer>
    </div>
  )
}
