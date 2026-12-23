'use client'

import * as React from 'react'
import { Copy, ExternalLink } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useDaymark } from '@/lib/daymark-store'
import type { WidgetConfig } from '@/lib/widget-config'
import { ColourField, Segmented, TextField, type Patch } from './controls'

export type InstallMode = 'inline' | 'popup'

const attribute = (value: string) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

async function copy(text: string, message: string) {
  try {
    await navigator.clipboard.writeText(text)
    toast(message)
  } catch {
    toast('Could not copy. Select the text and copy it yourself.')
  }
}

export function InstallOptions({ draft, patch, mode, setMode }: { draft: WidgetConfig; patch: Patch; mode: InstallMode; setMode: (mode: InstallMode) => void }) {
  return (
    <div className="space-y-5">
      <div className="grid gap-2" role="group" aria-label="How the widget appears">
        {([['inline', 'Inline', 'The booking form sits inside your page.'], ['popup', 'Popup', 'A button opens the form over your page.']] as const).map(([value, name, text]) => (
          <button key={value} type="button" aria-pressed={mode === value} onClick={() => setMode(value)} className={`rounded-xl border p-4 text-left transition-colors ${mode === value ? 'border-primary bg-accent' : 'hover:bg-muted'}`}><span className="block text-sm font-semibold">{name}</span><span className="mt-0.5 block text-sm text-muted-foreground">{text}</span></button>
        ))}
      </div>
      {mode === 'popup' && <>
        <TextField label="Button text" value={draft.popupLabel} maxLength={40} required onChange={popupLabel => patch({ popupLabel })} />
        <ColourField label="Button colour" value={draft.popupColor} onChange={popupColor => patch({ popupColor })} />
        <Segmented label="Button position" value={draft.popupPlacement} options={[['inline', 'In the page'], ['floating', 'Floating corner']]} onChange={popupPlacement => patch({ popupPlacement })} />
      </>}
    </div>
  )
}

export function InstallPanel({ draft, mode, dirty }: { draft: WidgetConfig; mode: InstallMode; dirty: boolean }) {
  const { workspace, widgetSettings, live } = useDaymark()
  const origin = live && typeof window !== 'undefined' ? window.location.origin : 'https://daymark.example'
  const local = live && /localhost|127\.0\.0\.1/.test(origin)
  const floating = mode === 'popup' && draft.popupPlacement === 'floating'
  const attributes = [
    `src="${origin}/widget.js"`,
    `data-business="${attribute(workspace.slug)}"`,
    `data-installation="${attribute(widgetSettings.installationId ?? '')}"`,
    ...(floating ? [] : ['data-target="#daymark-booking"']),
    ...(mode === 'popup' ? ['data-mode="popup"', ...(floating ? ['data-placement="floating"'] : []), `data-label="${attribute(draft.popupLabel)}"`, `data-accent="${attribute(draft.popupColor)}"`] : []),
    'defer',
  ]
  const snippet = `${floating ? '' : '<div id="daymark-booking"></div>\n'}<script\n  ${attributes.join('\n  ')}>\n</script>`
  const link = `${origin}/book/${workspace.slug}`
  const test = () => {
    if (!live) { toast('The demo workspace has no test page.'); return }
    const query = new URLSearchParams({ business: workspace.slug, mode, placement: draft.popupPlacement, label: draft.popupLabel, accent: draft.popupColor })
    window.open(`/widget-test?${query}`, '_blank', 'noopener,noreferrer')
  }

  return (
    <div className="min-w-0 space-y-4">
      <section className="panel p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="panel-title">Add this code to your website</h2><Button size="sm" onClick={() => void copy(snippet, 'Installation code copied')}><Copy />Copy code</Button></div>
        <p className="mt-1 text-sm text-muted-foreground">{floating ? 'Paste it before the closing body tag on every page that should show the button.' : mode === 'popup' ? 'Paste it where the booking button should appear.' : 'Paste it where the booking form should appear.'} For pages without the booking form, use the same script with data-analytics=&quot;only&quot;. Call Daymark.consent(&apos;granted&apos;) after your cookie choice, or Daymark.consent(&apos;denied&apos;) to stop optional tracking.</p>
        <pre className="mt-4 overflow-x-auto rounded-xl bg-[#12241F] p-4 text-[13px] leading-6 text-[#D7E7E0]">{snippet}</pre>
        {local && <p className="mt-3 rounded-xl bg-[#FFF6E7] px-4 py-3 text-sm text-[#815119]">This code points to {origin}, which only your computer can reach. Copy it again after Daymark is deployed.</p>}
      </section>
      <section className="panel p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="panel-title">Check that it works</h2><p className="mt-1 text-sm text-muted-foreground">{widgetSettings.lastSeenAt ? `Last loaded on ${widgetSettings.lastSeenOrigin || 'a website'}, ${new Date(widgetSettings.lastSeenAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}.` : 'Not detected on a website yet.'}</p></div>
          <Button variant="secondary" onClick={test}><ExternalLink />Test installation</Button>
        </div>
        {dirty && <p className="mt-3 text-sm text-muted-foreground">The test page shows your last saved design. Save first to include your latest changes.</p>}
      </section>
      <section className="panel p-5 sm:p-6">
        <h2 className="panel-title">Or share a link</h2>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row"><Input readOnly aria-label="Booking link" value={link} /><Button variant="secondary" onClick={() => void copy(link, 'Booking link copied')}>Copy</Button></div>
      </section>
    </div>
  )
}
