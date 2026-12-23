'use client'

import * as React from 'react'
import { useParams } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import type { WidgetField } from '@/lib/widget-config'

export default function ApprovePage() {
  const params = useParams<{ token: string }>()
  const [summary, setSummary] = React.useState<Record<string, unknown> | null>(null)
  const [fields, setFields] = React.useState<WidgetField[]>([])
  const [values, setValues] = React.useState<Record<string, unknown>>({ name: '', email: '', phone: '' })
  const [error, setError] = React.useState('')
  const [done, setDone] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const [nonce, setNonce] = React.useState('')

  React.useEffect(() => {
    void fetch(`/api/approve?token=${encodeURIComponent(params.token)}`, { headers: { 'x-daymark-review': '1' } })
      .then(response => response.json())
      .then(payload => {
        if (payload.summary) {
          setSummary(payload.summary)
          setNonce(String(payload.approval_nonce ?? ''))
          const nextFields = Array.isArray(payload.summary.fields) ? payload.summary.fields as WidgetField[] : []
          setFields(nextFields)
          const answers = Array.isArray(payload.summary.answers) ? payload.summary.answers as Array<{ fieldId: string; value: unknown }> : []
          const next: Record<string, unknown> = {
            name: String(payload.summary.name ?? ''),
            email: String(payload.summary.email ?? ''),
            phone: String(payload.summary.phone ?? ''),
          }
          for (const answer of answers) next[answer.fieldId] = answer.value
          setValues(next)
        } else {
          setError(payload?.error?.message ?? 'This approval link is not valid.')
        }
      })
  }, [params.token])

  const confirm = async () => {
    setBusy(true)
    const response = await fetch('/api/approve', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-daymark-human': '1' },
      body: JSON.stringify({ token: params.token, name: values.name, email: values.email, phone: values.phone, answers: values, idempotency_key: crypto.randomUUID(), approval_nonce: nonce }),
    })
    const payload = await response.json()
    setBusy(false)
    if (!response.ok) {
      setError(payload?.error?.message ?? 'This booking could not be confirmed.')
      return
    }
    setDone(payload.reference)
  }

  const decline = async () => {
    setBusy(true)
    const response = await fetch('/api/approve', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-daymark-human': '1' },
      body: JSON.stringify({ token: params.token, decline: true, approval_nonce: nonce }),
    })
    const payload = await response.json()
    setBusy(false)
    if (!response.ok) {
      setError(payload?.error?.message ?? 'This booking could not be declined.')
      return
    }
    setDone('declined')
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-8 sm:px-6">
      <div className="w-full max-w-lg rounded-[18px] border bg-white p-5 sm:p-8">
        <h1 className="text-2xl font-semibold">Review this booking</h1>
        <p className="mt-2 text-sm text-muted-foreground">Confirm only if these details are correct. An assistant cannot complete this step for you.</p>
        {summary && (
          <dl className="mt-5 space-y-2 text-sm">
            <div className="flex flex-col gap-0.5 sm:flex-row sm:justify-between sm:gap-4"><dt className="text-muted-foreground">Business</dt><dd className="break-words sm:text-right">{String(summary.business)}</dd></div>
            <div className="flex flex-col gap-0.5 sm:flex-row sm:justify-between sm:gap-4"><dt className="text-muted-foreground">Service</dt><dd className="break-words sm:text-right">{String(summary.service)}</dd></div>
            <div className="flex flex-col gap-0.5 sm:flex-row sm:justify-between sm:gap-4"><dt className="text-muted-foreground">When</dt><dd className="break-words sm:text-right">{String(summary.date)} · {String(summary.time)} · {String(summary.timezone)}</dd></div>
            <div className="flex flex-col gap-0.5 sm:flex-row sm:justify-between sm:gap-4"><dt className="text-muted-foreground">Location</dt><dd className="break-words sm:text-right">{String(summary.location)}</dd></div>
          </dl>
        )}
        {!done && (
          <div className="mt-5 grid gap-3">
            {fields.filter(field => !field.hidden).map(field => (
              <label key={field.id} className="text-sm font-medium">{field.label}
                {field.type === 'textarea' ? <Textarea className="mt-1.5" value={String(values[field.id] ?? '')} onChange={event => setValues(current => ({ ...current, [field.id]: event.target.value }))} />
                  : field.type === 'consent' ? <span className="mt-1.5 flex items-center gap-2 font-normal"><input type="checkbox" checked={Boolean(values[field.id])} onChange={event => setValues(current => ({ ...current, [field.id]: event.target.checked }))} /> I agree</span>
                  : field.type === 'select' || field.type === 'radio' ? (
                    <select className="mt-1.5 h-10 w-full rounded-[9px] border px-3 text-base md:text-sm" value={String(values[field.id] ?? '')} onChange={event => setValues(current => ({ ...current, [field.id]: event.target.value }))}>
                      <option value="">Choose an option</option>
                      {field.options.map(option => <option key={option} value={option}>{option}</option>)}
                    </select>
                  ) : field.type === 'checkbox' ? (
                    <span className="mt-1.5 grid gap-1 font-normal">{field.options.map(option => {
                      const selected = Array.isArray(values[field.id]) ? values[field.id] as string[] : []
                      return <label key={option} className="flex items-center gap-2"><input type="checkbox" checked={selected.includes(option)} onChange={event => setValues(current => ({ ...current, [field.id]: event.target.checked ? [...selected, option] : selected.filter(item => item !== option) }))} />{option}</label>
                    })}</span>
                  ) : <Input className="mt-1.5" type={field.system === 'email' ? 'email' : field.type === 'phone' ? 'tel' : field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'text'} value={String(values[field.id] ?? '')} onChange={event => setValues(current => ({ ...current, [field.id]: event.target.value }))} />}
              </label>
            ))}
          </div>
        )}
        {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
        {done ? <p className="mt-5 text-sm text-primary">{done === 'declined' ? 'This booking request was declined.' : `Booking confirmed. Reference ${done}.`}</p> : <div className="mt-6 grid gap-2"><Button className="w-full" disabled={busy || !summary} onClick={() => void confirm()}>{busy ? 'Confirming…' : 'Confirm booking'}</Button><Button className="w-full" variant="secondary" disabled={busy || !summary} onClick={() => void decline()}>Decline</Button></div>}
      </div>
    </main>
  )
}
