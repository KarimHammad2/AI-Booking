'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, CalendarDays, Globe, Waypoints } from 'lucide-react'
import { DaymarkLogo } from '@/components/brand'
import { SetupGuide } from '@/components/setup-guide'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useDaymark } from '@/lib/daymark-store'
import { HOW_DAYMARK_WORKS } from '@/lib/setup-guide'

const HOW_ICONS = [CalendarDays, Globe, Waypoints, CalendarDays]

export default function OnboardingPage() {
  const router = useRouter()
  const { workspaces, addWorkspace } = useDaymark()
  const [step, setStep] = React.useState<'welcome' | 'create'>('welcome')
  const [name, setName] = React.useState('')
  const [location, setLocation] = React.useState('')
  const [serviceName, setServiceName] = React.useState('Appointment')
  const [error, setError] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const hasWorkspace = workspaces.length > 0

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!name.trim() || !location.trim() || !serviceName.trim()) {
      setError('Enter a business name, location and first service.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await addWorkspace({
        name: name.trim(),
        location: location.trim(),
        serviceName: serviceName.trim(),
        duration: 30,
        meetingType: 'In person',
        daysOpen: [true, true, true, true, true, false, false],
        openingTime: '09:00',
        closingTime: '17:00',
      })
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not create this business.')
    } finally {
      setBusy(false)
    }
  }

  if (hasWorkspace) {
    return (
      <main className="min-h-dvh bg-background px-4 py-8 sm:px-6">
        <div className="mx-auto mb-6 flex w-full max-w-3xl items-center justify-between gap-3">
          <DaymarkLogo />
          <p className="text-sm text-muted-foreground">Step 3 of 3</p>
        </div>
        <SetupGuide variant="onboarding" onFinished={() => router.push('/dashboard')} />
      </main>
    )
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-8 sm:px-6">
      <div className="w-full max-w-xl rounded-[18px] border bg-white p-5 sm:p-8">
        <div className="flex items-center justify-between gap-3">
          <DaymarkLogo />
          <p className="text-sm text-muted-foreground">{step === 'welcome' ? 'Step 1 of 3' : 'Step 2 of 3'}</p>
        </div>
        {step === 'welcome' ? (
          <>
            <h1 className="mt-6 text-2xl font-semibold tracking-[-0.8px]">Welcome to Daymark</h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">This short guide shows how the application works, then walks you through setting up your first business.</p>
            <div className="mt-5 grid gap-3">
              {HOW_DAYMARK_WORKS.map((item, index) => {
                const Icon = HOW_ICONS[index] ?? CalendarDays
                return (
                  <article key={item.title} className="flex gap-3 rounded-xl border border-[#EBEFED] bg-[#F8FAF9] p-4">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent text-primary"><Icon className="size-4" strokeWidth={1.8} /></span>
                    <div>
                      <h2 className="text-sm font-semibold">{item.title}</h2>
                      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{item.text}</p>
                    </div>
                  </article>
                )
              })}
            </div>
            <Button className="mt-6 w-full" onClick={() => setStep('create')}>Continue to setup <ArrowRight data-icon="inline-end" /></Button>
          </>
        ) : (
          <form onSubmit={event => void submit(event)}>
            <h1 className="mt-6 text-2xl font-semibold tracking-[-0.8px]">Create your first business</h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">This creates the workspace. Next you will get the exact steps for services, hours, the booking widget and AI bookings.</p>
            <label className="mt-5 block text-sm font-medium">Business name<Input className="mt-1.5" value={name} onChange={event => setName(event.target.value)} /></label>
            <label className="mt-4 block text-sm font-medium">Public location<Input className="mt-1.5" value={location} onChange={event => setLocation(event.target.value)} /></label>
            <label className="mt-4 block text-sm font-medium">First service<Input className="mt-1.5" value={serviceName} onChange={event => setServiceName(event.target.value)} /></label>
            {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
            <div className="mt-6 flex flex-col gap-2 sm:flex-row">
              <Button className="sm:flex-1" type="button" variant="secondary" onClick={() => setStep('welcome')}>Back</Button>
              <Button className="sm:flex-1" type="submit" disabled={busy}>{busy ? 'Creating…' : 'Create workspace'}</Button>
            </div>
          </form>
        )}
      </div>
    </main>
  )
}
