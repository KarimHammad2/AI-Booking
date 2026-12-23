'use client'

import * as React from 'react'

export default function WidgetTestPage() {
  const [business, setBusiness] = React.useState('willow-nursery')
  const [mode, setMode] = React.useState('inline')

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const slug = params.get('business')?.trim() || 'willow-nursery'
    const nextMode = params.get('mode') === 'popup' ? 'popup' : 'inline'
    const placement = params.get('placement') === 'floating' ? 'floating' : 'inline'
    setBusiness(slug)
    setMode(nextMode)
    const mount = document.getElementById('daymark-booking')
    if (mount) {
      mount.removeAttribute('data-daymark-mounted')
      mount.replaceChildren()
    }
    const mountWidget = (installation: string) => {
      const script = document.createElement('script')
      script.src = '/widget.js'
      script.defer = true
      script.dataset.business = slug
      script.dataset.installation = installation
      script.dataset.target = '#daymark-booking'
      script.dataset.mode = nextMode
      script.dataset.placement = placement
      script.dataset.label = params.get('label') || 'Book an appointment'
      if (params.get('daymark_debug') === '1') script.dataset.environment = 'test'
      const accent = params.get('accent')
      if (accent) script.dataset.accent = accent
      document.body.appendChild(script)
      const grant = document.getElementById('grant-consent')
      grant?.addEventListener('click', () => {
        const host = window as Window & { Daymark?: { consent?: (status: string) => void } }
        host.Daymark?.consent?.('granted')
      })
    }
    if (slug === 'willow-nursery') {
      mountWidget('')
    } else {
      void fetch(`/api/v1/businesses/${encodeURIComponent(slug)}/services`).then(async response => {
        const payload = await response.json().catch(() => null)
        mountWidget(response.ok ? payload?.widget?.installation_id ?? '' : '')
      }).catch(() => mountWidget(''))
    }
    return () => {
      document.querySelectorAll('script[src="/widget.js"]').forEach(node => node.remove())
      document.getElementById('daymark-booking-dialog')?.remove()
      document.getElementById('daymark-booking-float')?.remove()
    }
  }, [])

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
      <h1 className="text-2xl font-semibold">Widget host test page</h1>
      <p className="mt-2 text-sm text-muted-foreground">This page loads the versioned installer against a public business slug.</p>
      <p className="mt-1 text-sm text-muted-foreground">Current business: {business} · {mode === 'popup' ? 'Popup button' : 'Inline widget'}</p>
      <button id="grant-consent" type="button" className="mt-4 text-sm font-semibold text-primary">Grant analytics consent</button>
      <div id="daymark-booking" className="mt-6" />
    </main>
  )
}
