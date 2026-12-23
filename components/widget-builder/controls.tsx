'use client'

import * as React from 'react'
import { ImagePlus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { isHex, type WidgetConfig } from '@/lib/widget-config'

export type Patch = (next: Partial<WidgetConfig>) => void

export function TextField({ label, value, onChange, hint, long, required, ...props }: { label: string; value: string; onChange: (value: string) => void; hint?: string; long?: boolean; required?: boolean; placeholder?: string; maxLength?: number; onFocus?: () => void }) {
  const empty = required && !value.trim()
  const shared = { ...props, className: 'mt-1.5', value, 'aria-invalid': empty || undefined, onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(event.target.value) }
  return (
    <label className="block text-sm font-medium">{label}
      {long ? <Textarea {...shared} /> : <Input {...shared} />}
      {empty ? <span className="mt-1 block text-xs font-normal text-destructive">This cannot be empty.</span> : hint && <span className="mt-1 block text-xs font-normal text-muted-foreground">{hint}</span>}
    </label>
  )
}

export function ColourField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const valid = isHex(value)
  return (
    <div>
      <p className="text-sm font-medium">{label}</p>
      <div className="mt-1.5 flex items-center gap-2">
        <input type="color" aria-label={`${label} picker`} value={valid ? value : '#ffffff'} onChange={event => onChange(event.target.value.toUpperCase())} className="size-10 shrink-0 cursor-pointer rounded-[9px] border border-input bg-white p-1" />
        <Input aria-label={`${label} hex code`} value={value} maxLength={7} aria-invalid={!valid || undefined} onChange={event => onChange(event.target.value)} />
      </div>
      {!valid && <p className="mt-1 text-xs text-destructive">Use a code like #096550.</p>}
    </div>
  )
}

export function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (value: T) => void }) {
  return (
    <div>
      <p className="text-sm font-medium">{label}</p>
      <div role="group" aria-label={label} className="mt-1.5 flex rounded-[10px] bg-muted p-1">
        {options.map(([item, name]) => (
          <button key={item} type="button" aria-pressed={value === item} onClick={() => onChange(item)} className={`min-h-9 flex-1 rounded-[7px] px-2 text-sm transition-colors ${value === item ? 'bg-white font-medium shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}>{name}</button>
        ))}
      </div>
    </div>
  )
}

export function ToggleRow({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div><p className="text-sm font-medium">{label}</p>{hint && <p className="text-xs text-muted-foreground">{hint}</p>}</div>
      <Switch aria-label={label} checked={checked} onCheckedChange={onChange} />
    </div>
  )
}

export function ImageField({ label, hint, url, busy, onUpload, onRemove, children }: { label: string; hint: string; url?: string | null; busy?: boolean; onUpload: (file: File) => void; onRemove?: () => void; children?: React.ReactNode }) {
  const input = React.useRef<HTMLInputElement>(null)
  return (
    <div>
      <p className="text-sm font-medium">{label}</p>
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" aria-label={label} onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) onUpload(file) }} />
      {url ? (
        <div className="mt-1.5 flex items-center gap-3 rounded-xl border p-3">
          <img src={url} alt="" className="size-14 rounded-lg object-cover" />
          <div className="ml-auto flex gap-2">
            {onRemove && <Button variant="ghost" size="sm" disabled={busy} onClick={onRemove}>Remove</Button>}
            <Button variant="secondary" size="sm" disabled={busy} onClick={() => input.current?.click()}>{busy ? 'Saving…' : 'Replace'}</Button>
          </div>
        </div>
      ) : (
        <button type="button" disabled={busy} onClick={() => input.current?.click()} className="mt-1.5 flex w-full items-center gap-3 rounded-xl border border-dashed border-input p-4 text-left transition-colors hover:bg-muted">
          <ImagePlus className="size-5 text-muted-foreground" strokeWidth={1.8} />
          <span><span className="block text-sm font-medium">{busy ? 'Uploading…' : 'Upload an image'}</span><span className="block text-xs text-muted-foreground">{hint}</span></span>
        </button>
      )}
      {children}
    </div>
  )
}
