'use client'

import * as React from 'react'
import { ArrowLeft, ArrowRight, ChevronDown } from 'lucide-react'
import { toast } from 'sonner'
import type { PreviewStage } from '@/components/booking-view'
import { Button } from '@/components/ui/button'
import { useDaymark } from '@/lib/daymark-store'
import { defaultWidgetConfig, normalizeWidgetConfig, parseWidgetConfig, type WidgetConfig } from '@/lib/widget-config'
import { ColourField, ImageField, Segmented, TextField, ToggleRow } from './controls'
import { InstallOptions, InstallPanel, type InstallMode } from './install'
import { WidgetPreview } from './preview'
import { QuestionsPanel } from './questions'

const steps = [
  { name: 'Brand', title: 'Start with your brand', text: 'Your logo, image and welcome message.' },
  { name: 'Style', title: 'Choose a style', text: 'Match the booking page to your website.' },
  { name: 'Wording', title: 'Adjust the wording', text: 'Open a step to edit its text. The preview follows.' },
  { name: 'Questions', title: 'Decide what to ask', text: 'Customers answer these before they book.' },
  { name: 'Confirmation', title: 'Say thank you', text: 'What customers see after they book.' },
  { name: 'Install', title: 'Add it to your website', text: 'Choose how the booking form appears.' },
] as const

const colours = ['#096550', '#279271', '#2F80ED', '#9781DB', '#D4537E', '#E09B51', '#172D28']
const placeholders = ['{name}', '{service}', '{date}', '{time}', '{business}']
const stageNames: Record<PreviewStage, string> = { service: 'Service step', date: 'Date and time step', details: 'Details step', review: 'Review step', thanks: 'Confirmation' }
const wording: { stage: PreviewStage; name: string }[] = [
  { stage: 'service', name: 'Service' },
  { stage: 'date', name: 'Date and time' },
  { stage: 'details', name: 'Your details' },
  { stage: 'review', name: 'Review' },
]

function same(a: unknown, b: unknown) {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null)
}

/** Applies a newly saved config while keeping settings the owner has edited since `base`. */
function rebase(draft: WidgetConfig, base: WidgetConfig, saved: WidgetConfig): WidgetConfig {
  const edits = Object.entries(draft).filter(([key, value]) => !same(value, base[key as keyof WidgetConfig]))
  return { ...saved, ...Object.fromEntries(edits) }
}

function LayoutSketch({ layout }: { layout: WidgetConfig['layout'] }) {
  const line = <span className="block h-1 rounded-full bg-[#CBD6D1]" />
  return (
    <span aria-hidden="true" className={`flex h-12 w-full overflow-hidden rounded-md border bg-white ${layout === 'side' ? '' : 'flex-col'}`}>
      {layout === 'side' && <span className="w-1/3 bg-[#CFE5DA]" />}
      {layout === 'banner' && <span className="h-4 bg-[#CFE5DA]" />}
      <span className="flex flex-1 flex-col justify-center gap-1.5 px-2">{line}{line}</span>
    </span>
  )
}

export function WidgetPage() {
  const { workspace } = useDaymark()
  return <WidgetBuilder key={workspace.id} />
}

function WidgetBuilder() {
  const { widgetSettings, updateWidgetSettings, workspace, live, uploadLogo, uploadWidgetImage, removeWidgetImage } = useDaymark()
  const saved = normalizeWidgetConfig(widgetSettings.config ?? defaultWidgetConfig({
    heading: widgetSettings.heading,
    button_label: widgetSettings.buttonText,
    accent: widgetSettings.accent,
    show_service_details: widgetSettings.showServiceDetails,
    show_branding: widgetSettings.showDaymarkBranding,
  }))
  const savedJson = JSON.stringify(saved)
  const [step, setStep] = React.useState(0)
  const [draft, setDraft] = React.useState(saved)
  const [mode, setMode] = React.useState<InstallMode>('inline')
  const [wordingStage, setWordingStage] = React.useState<PreviewStage>('service')
  const [thanksField, setThanksField] = React.useState<'thankYouHeading' | 'thankYouMessage'>('thankYouMessage')
  const [saving, setSaving] = React.useState(false)
  const [uploading, setUploading] = React.useState<string | null>(null)
  const base = React.useRef(saved)
  const top = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    const next = JSON.parse(savedJson) as WidgetConfig
    const previous = base.current
    base.current = next
    setDraft(current => rebase(current, previous, next))
  }, [savedJson])

  const dirty = !same(draft, saved)
  React.useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const patch = React.useCallback((next: Partial<WidgetConfig>) => setDraft(current => ({ ...current, ...next })), [])
  const setAccent = (accent: string) => setDraft(current => ({ ...current, accent, popupColor: current.popupColor === current.accent ? accent : current.popupColor }))

  const save = async () => {
    const before = base.current
    setSaving(true)
    try {
      const config = parseWidgetConfig(draft)
      setDraft(config)
      base.current = config
      await updateWidgetSettings({ ...widgetSettings, heading: config.heading, buttonText: config.buttonLabel, accent: config.accent, showServiceDetails: config.showServiceDetails, showDaymarkBranding: config.showBranding, config })
      return true
    } catch (error) {
      base.current = before
      toast(error instanceof Error ? error.message : 'Could not save the booking widget.')
      return false
    } finally {
      setSaving(false)
    }
  }

  const goTo = (next: number) => {
    setStep(next)
    top.current?.scrollIntoView({ block: 'start' })
  }
  const next = async () => { if (!dirty || await save()) goTo(step + 1) }

  const runUpload = async (kind: string, task: () => Promise<void>, done: string) => {
    if (!live) { toast('Images are not stored in the demo workspace.'); return }
    setUploading(kind)
    try {
      await task()
      toast(done)
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Could not save this image.')
    } finally {
      setUploading(null)
    }
  }

  const current = steps[step]
  const stage: PreviewStage = current.name === 'Wording' ? wordingStage : current.name === 'Questions' ? 'details' : current.name === 'Confirmation' ? 'thanks' : 'service'
  const last = step === steps.length - 1

  return (
    <div ref={top} className="scroll-mt-24">
      <div className="mb-5 flex items-start justify-between gap-3 sm:mb-6 sm:items-center">
        <h1 className="page-title">Booking widget</h1>
        <div className="flex min-h-10 shrink-0 flex-wrap items-center justify-end gap-2">
          <p role="status" className="mr-1 text-sm text-muted-foreground">{saving ? 'Saving…' : dirty ? 'Unsaved changes' : 'All changes saved'}</p>
          {dirty && <><Button variant="ghost" disabled={saving} onClick={() => setDraft(saved)}>Discard</Button><Button disabled={saving} onClick={() => void save()}>Save</Button></>}
        </div>
      </div>

      <nav aria-label="Widget setup steps" className="mb-6">
        <ol className="grid grid-cols-6 gap-1.5 sm:gap-2">
          {steps.map((item, index) => (
            <li key={item.name}>
              <button type="button" aria-label={`Step ${index + 1}: ${item.name}`} aria-current={step === index ? 'step' : undefined} onClick={() => goTo(index)} className={`w-full border-t-[3px] pb-1 pt-2.5 text-left text-sm transition-colors ${step === index ? 'border-primary font-semibold' : 'text-muted-foreground hover:border-[#B9CBC3] hover:text-foreground'}`}>
                <span className="num mr-1.5">{index + 1}</span><span className="hidden md:inline">{item.name}</span>
              </button>
            </li>
          ))}
        </ol>
        <p className="mt-2 text-sm font-medium md:hidden">{current.name}</p>
      </nav>

      <div className="grid gap-6 lg:grid-cols-[minmax(320px,380px)_minmax(0,1fr)]">
        <section className="panel min-w-0 self-start" aria-label={current.name}>
          <div className="p-5 sm:p-6">
            <h2 className="text-xl font-semibold tracking-tight">{current.title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{current.text}</p>
            <div className="mt-6 space-y-5">
              {current.name === 'Brand' && <>
                <ImageField label="Logo" hint="PNG, JPEG or WebP" url={workspace.logoUrl} busy={uploading === 'logo'} onUpload={file => void runUpload('logo', () => uploadLogo(file), 'Logo saved')} />
                <ImageField label="Cover image" hint="Optional. PNG, JPEG or WebP, up to 4 MB" url={draft.coverImageUrl} busy={uploading === 'cover'} onUpload={file => void runUpload('cover', () => uploadWidgetImage(file, 'cover'), 'Cover image saved')} onRemove={() => void runUpload('cover', () => removeWidgetImage('cover'), 'Cover image removed')}>
                  {draft.coverImageUrl && <div className="mt-3"><Segmented label="Focus" value={draft.coverPosition} options={[['top', 'Top'], ['center', 'Centre'], ['bottom', 'Bottom']]} onChange={coverPosition => patch({ coverPosition })} /></div>}
                </ImageField>
                <p className="text-xs text-muted-foreground">Images go live as soon as they upload.</p>
                <TextField label="Heading" value={draft.heading} maxLength={80} required onChange={heading => patch({ heading })} />
                <TextField label="Introduction" value={draft.intro} maxLength={200} long onChange={intro => patch({ intro })} />
              </>}

              {current.name === 'Style' && <>
                <div>
                  <p className="text-sm font-medium">Layout</p>
                  <div role="group" aria-label="Layout" className="mt-1.5 grid grid-cols-3 gap-2">
                    {([['side', 'Side panel'], ['banner', 'Banner'], ['compact', 'Compact']] as const).map(([value, name]) => <button key={value} type="button" aria-pressed={draft.layout === value} onClick={() => patch({ layout: value })} className={`rounded-xl border p-2 text-center text-xs font-medium transition-colors ${draft.layout === value ? 'border-primary bg-accent' : 'hover:bg-muted'}`}><LayoutSketch layout={value} /><span className="mt-2 block">{name}</span></button>)}
                  </div>
                </div>
                <div>
                  <ColourField label="Accent colour" value={draft.accent} onChange={setAccent} />
                  <div className="mt-3 flex flex-wrap gap-2.5">{colours.map(colour => <button key={colour} type="button" aria-label={`Use ${colour}`} aria-pressed={draft.accent === colour} onClick={() => setAccent(colour)} className={`size-7 rounded-full ${draft.accent === colour ? 'ring-2 ring-foreground ring-offset-2' : ''}`} style={{ background: colour }} />)}</div>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <ColourField label="Page" value={draft.pageBackground} onChange={pageBackground => patch({ pageBackground })} />
                  <ColourField label="Panel" value={draft.panelColor} onChange={panelColor => patch({ panelColor })} />
                </div>
                <Segmented label="Font" value={draft.font} options={[['inter', 'Inter'], ['serif', 'Serif'], ['system', 'System']]} onChange={font => patch({ font })} />
                <Segmented label="Corners" value={draft.corners} options={[['rounded', 'Rounded'], ['soft', 'Soft'], ['square', 'Square']]} onChange={corners => patch({ corners })} />
                <ToggleRow label="Daymark credit" hint="Small text below the form" checked={draft.showBranding} onChange={showBranding => patch({ showBranding })} />
              </>}

              {current.name === 'Wording' && (
                <div className="space-y-2">
                  {wording.map(item => {
                    const expanded = wordingStage === item.stage
                    return (
                      <div key={item.stage} className="rounded-xl border">
                        <button type="button" aria-expanded={expanded} onClick={() => setWordingStage(item.stage)} className="flex min-h-12 w-full items-center justify-between px-4 text-left text-sm font-medium">{item.name}<ChevronDown className={`size-4 text-muted-foreground transition-transform ${expanded ? 'rotate-180' : ''}`} /></button>
                        {expanded && (
                          <div className="space-y-4 border-t p-4">
                            {item.stage === 'service' && <>
                              <TextField label="Heading" value={draft.serviceHeading} maxLength={80} required onChange={serviceHeading => patch({ serviceHeading })} />
                              <TextField label="Button" value={draft.buttonLabel} maxLength={40} required onChange={buttonLabel => patch({ buttonLabel })} />
                              <ToggleRow label="Service details" hint="Show duration and meeting type" checked={draft.showServiceDetails} onChange={showServiceDetails => patch({ showServiceDetails })} />
                            </>}
                            {item.stage === 'date' && <>
                              <TextField label="Heading" value={draft.dateHeading} maxLength={80} required onChange={dateHeading => patch({ dateHeading })} />
                              <TextField label="Button" value={draft.continueLabel} maxLength={40} required onChange={continueLabel => patch({ continueLabel })} />
                            </>}
                            {item.stage === 'details' && <>
                              <TextField label="Heading" value={draft.detailsHeading} maxLength={80} required onChange={detailsHeading => patch({ detailsHeading })} />
                              <TextField label="Introduction" value={draft.detailsIntro} maxLength={200} long onChange={detailsIntro => patch({ detailsIntro })} />
                              <TextField label="Button" value={draft.reviewLabel} maxLength={40} required onChange={reviewLabel => patch({ reviewLabel })} />
                            </>}
                            {item.stage === 'review' && <>
                              <TextField label="Heading" value={draft.reviewHeading} maxLength={80} required onChange={reviewHeading => patch({ reviewHeading })} />
                              <TextField label="Button" value={draft.confirmLabel} maxLength={40} required onChange={confirmLabel => patch({ confirmLabel })} />
                            </>}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}

              {current.name === 'Questions' && <QuestionsPanel fields={draft.fields} onChange={update => setDraft(value => ({ ...value, fields: update(value.fields) }))} />}

              {current.name === 'Confirmation' && <>
                <TextField label="Heading" value={draft.thankYouHeading} maxLength={120} required onFocus={() => setThanksField('thankYouHeading')} onChange={thankYouHeading => patch({ thankYouHeading })} />
                <TextField label="Message" value={draft.thankYouMessage} maxLength={400} long onFocus={() => setThanksField('thankYouMessage')} onChange={thankYouMessage => patch({ thankYouMessage })} />
                <div>
                  <p className="text-xs text-muted-foreground">Add booking details to the {thanksField === 'thankYouHeading' ? 'heading' : 'message'}:</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">{placeholders.map(item => <button key={item} type="button" className="min-h-8 rounded-lg bg-muted px-2.5 text-xs font-medium hover:bg-accent" onClick={() => setDraft(value => ({ ...value, [thanksField]: `${value[thanksField].trimEnd()} ${item}`.slice(0, thanksField === 'thankYouHeading' ? 120 : 400) }))}>{item}</button>)}</div>
                </div>
                <ImageField label="Image" hint="Optional. PNG, JPEG or WebP, up to 4 MB" url={draft.thankYouImageUrl} busy={uploading === 'thankYou'} onUpload={file => void runUpload('thankYou', () => uploadWidgetImage(file, 'thankYou'), 'Image saved')} onRemove={() => void runUpload('thankYou', () => removeWidgetImage('thankYou'), 'Image removed')} />
                <ToggleRow label="Booking summary" checked={draft.showSummary} onChange={showSummary => patch({ showSummary })} />
                <ToggleRow label="Booking reference" checked={draft.showReference} onChange={showReference => patch({ showReference })} />
                <ToggleRow label="Add to calendar" checked={draft.showCalendar} onChange={showCalendar => patch({ showCalendar })} />
                <TextField label="Extra button" value={draft.customButtonLabel} maxLength={40} placeholder="Visit our website" onChange={customButtonLabel => patch({ customButtonLabel })} />
                {draft.customButtonLabel && <TextField label="Button link" value={draft.customButtonUrl} maxLength={300} placeholder="https://" hint={draft.customButtonUrl ? undefined : 'The button appears once it has a link.'} onChange={customButtonUrl => patch({ customButtonUrl })} />}
              </>}

              {last && <InstallOptions draft={draft} patch={patch} mode={mode} setMode={setMode} />}
            </div>
          </div>
          {(step > 0 || !last) && (
            <div className="flex items-center justify-between gap-3 border-t px-5 py-4 sm:px-6">
              {step > 0 && <Button variant="ghost" onClick={() => goTo(step - 1)}><ArrowLeft />Back</Button>}
              {!last && <Button className="ml-auto" disabled={saving} onClick={() => void next()}>{saving ? 'Saving…' : dirty ? 'Save and continue' : 'Continue'}<ArrowRight /></Button>}
            </div>
          )}
        </section>

        {last ? <InstallPanel draft={draft} mode={mode} dirty={dirty} /> : <WidgetPreview draft={draft} stage={stage} caption={dirty ? 'Customers see these changes after you save.' : stageNames[stage]} />}
      </div>
    </div>
  )
}
