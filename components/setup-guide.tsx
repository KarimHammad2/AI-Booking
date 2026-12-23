'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowRight, Check, Circle, Copy } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { useDaymark } from '@/lib/daymark-store'
import {
  HOW_DAYMARK_WORKS,
  SETUP_STEPS,
  dashboardHref,
  mergeCompletedSteps,
  readSetupGuide,
  writeSetupGuide,
  type SetupStep,
  type SetupStepId,
} from '@/lib/setup-guide'

function useGuideProgress() {
  const { workspace } = useDaymark()
  const [stored, setStored] = React.useState<{ started?: boolean; dismissed?: boolean; done?: SetupStepId[] }>({})

  React.useEffect(() => {
    setStored(readSetupGuide(workspace.id))
  }, [workspace.id])

  const completed = mergeCompletedSteps(workspace, stored)
  const remaining = SETUP_STEPS.filter(step => !completed.includes(step.id))

  const markDone = (id: SetupStepId) => {
    const next = { ...stored, done: Array.from(new Set([...(stored.done ?? []), id])) }
    writeSetupGuide(workspace.id, next)
    setStored(next)
  }

  const dismiss = () => {
    const next = { ...stored, dismissed: true }
    writeSetupGuide(workspace.id, next)
    setStored(next)
  }

  const restore = () => {
    const next = { ...stored, dismissed: false }
    writeSetupGuide(workspace.id, next)
    setStored(next)
  }

  return { stored, completed, remaining, markDone, dismiss, restore, dismissed: Boolean(stored.dismissed) }
}

export function SetupChecklist({ onOpenGuide, onNavigate }: { onOpenGuide: () => void; onNavigate: (page: string) => void }) {
  const { live, owner } = useDaymark()
  const { remaining, dismissed, completed, stored } = useGuideProgress()
  if (!live || owner.role !== 'Workspace owner' || !stored.started || dismissed || remaining.length === 0) return null

  return (
    <section className="panel mb-5 overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 px-4 py-5 sm:px-6">
        <div className="min-w-0">
          <h2 className="panel-title">Finish setting up Daymark</h2>
          <p className="mt-1 text-sm text-muted-foreground">{completed.length} of {SETUP_STEPS.length} steps done. Follow the guide to open booking on your website and see how the workspace works.</p>
        </div>
        <Button variant="secondary" onClick={onOpenGuide}>Open setup guide</Button>
      </div>
      <div className="divide-y border-t">
        {remaining.slice(0, 4).map(step => (
          <button key={step.id} type="button" onClick={() => onNavigate(step.page)} className="flex w-full items-start gap-3 px-4 py-3.5 text-left hover:bg-muted/40 sm:px-6">
            <Circle className="mt-0.5 size-4 shrink-0 text-muted-foreground" strokeWidth={1.8} />
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{step.title}{step.optional ? ' · Optional' : ''}</span>
              <span className="mt-0.5 block text-sm text-muted-foreground">{step.summary}</span>
            </span>
            <ArrowRight className="mt-1 size-4 shrink-0 text-primary" strokeWidth={1.8} />
          </button>
        ))}
      </div>
    </section>
  )
}

export function SetupGuide({
  variant,
  onNavigate,
  onFinished,
}: {
  variant: 'onboarding' | 'dashboard'
  onNavigate?: (page: string) => void
  onFinished?: () => void
}) {
  const router = useRouter()
  const { workspace, live } = useDaymark()
  const { completed, remaining, markDone, dismiss, restore, dismissed } = useGuideProgress()
  const [openId, setOpenId] = React.useState<SetupStepId>(remaining[0]?.id ?? 'daily')
  const origin = live && typeof window !== 'undefined' ? window.location.origin : ''
  const bookingLink = `${origin}/book/${workspace.slug}`

  const openStep = (step: SetupStep) => {
    markDone(step.id)
    if (onNavigate) {
      onNavigate(step.page)
      return
    }
    router.push(dashboardHref(step.page))
  }

  const copyLink = () => {
    void navigator.clipboard?.writeText(bookingLink).then(() => toast('Booking link copied')).catch(() => toast('Could not copy the booking link.'))
  }

  return (
    <div className={variant === 'onboarding' ? 'mx-auto w-full max-w-3xl' : ''}>
      {variant === 'dashboard' && (
        <div className="mb-5 flex items-start justify-between gap-3 sm:mb-6 sm:items-end">
          <div className="min-w-0">
            <h1 className="page-title">Setup guide</h1>
            <p className="mt-1 text-muted-foreground">How Daymark works, and the exact steps to get this business ready to take bookings.</p>
          </div>
        </div>
      )}

      <section className="panel p-5 sm:p-7">
        <p className="text-sm font-semibold text-primary">How Daymark works</p>
        <h2 className={`${variant === 'onboarding' ? 'mt-2 text-[28px] leading-8 tracking-[-1.1px] sm:text-[32px] sm:leading-9' : 'mt-2 text-xl'} font-semibold`}>
          {workspace.name} is ready. Here is how to set everything up.
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Daymark keeps one calendar for staff, your website and AI assistants. Work through the steps below in order. You can skip optional connections and come back to this guide later.
        </p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {HOW_DAYMARK_WORKS.map(item => (
            <article key={item.title} className="rounded-xl border border-[#EBEFED] bg-[#F8FAF9] p-4">
              <h3 className="text-sm font-semibold">{item.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{item.text}</p>
            </article>
          ))}
        </div>
        {live && (
          <div className="mt-5 flex flex-col gap-2 rounded-xl border px-4 py-3 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">Your booking link</p>
              <p className="truncate text-sm text-muted-foreground">{bookingLink}</p>
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={copyLink}><Copy data-icon="inline-start" />Copy link</Button>
              <Button variant="secondary" onClick={() => window.open(bookingLink, '_blank', 'noopener,noreferrer')}>Preview</Button>
            </div>
          </div>
        )}
      </section>

      <section className="mt-5 space-y-3">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="panel-title">Set up this business</h2>
            <p className="mt-1 text-sm text-muted-foreground">{completed.length} of {SETUP_STEPS.length} steps done.</p>
          </div>
        </div>
        {SETUP_STEPS.map((step, index) => {
          const done = completed.includes(step.id)
          const open = openId === step.id
          return (
            <article key={step.id} className="panel overflow-hidden">
              <button type="button" className="flex w-full items-start gap-3 px-4 py-4 text-left sm:px-6" onClick={() => setOpenId(step.id)} aria-expanded={open}>
                <span className={`mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${done ? 'bg-accent text-primary' : 'bg-[#F3F6F5] text-muted-foreground'}`}>
                  {done ? <Check className="size-4" strokeWidth={2} /> : index + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{step.title}{step.optional ? <span className="ml-2 text-xs font-medium text-muted-foreground">Optional</span> : null}</span>
                  <span className="mt-0.5 block text-sm text-muted-foreground">{step.summary}</span>
                </span>
              </button>
              {open && (
                <div className="border-t px-4 py-4 sm:px-6">
                  <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed text-[#354943]">
                    {step.instructions.map(line => <li key={line}>{line}</li>)}
                  </ol>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button onClick={() => openStep(step)}>Open {step.page}<ArrowRight data-icon="inline-end" /></Button>
                    {!done && <Button variant="secondary" onClick={() => markDone(step.id)}>Mark as done</Button>}
                  </div>
                </div>
              )}
            </article>
          )
        })}
      </section>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        {variant === 'onboarding' ? (
          <>
            <Button variant="ghost" onClick={() => { dismiss(); onFinished?.() }}>Skip for now</Button>
            <Button onClick={() => onFinished?.()}>Open dashboard</Button>
          </>
        ) : (
          <>
            {dismissed ? (
              <Button variant="secondary" onClick={restore}>Show this guide on Overview</Button>
            ) : (
              <Button variant="ghost" onClick={dismiss}>Hide checklist on Overview</Button>
            )}
            {onNavigate && <Button onClick={() => onNavigate('Overview')}>Go to Overview</Button>}
          </>
        )}
      </div>
      {variant === 'onboarding' && (
        <p className="mt-4 text-center text-sm text-muted-foreground">
          You can reopen this later from Setup guide in the dashboard. <Link href="/dashboard" className="font-semibold text-primary">Go to dashboard</Link>
        </p>
      )}
    </div>
  )
}
