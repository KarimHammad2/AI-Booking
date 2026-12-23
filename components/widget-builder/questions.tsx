'use client'

import * as React from 'react'
import { ArrowDown, ArrowUp, ChevronDown, Copy, GripVertical, Plus, Trash2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { FIELD_TYPES, newFieldId, type FieldType, type WidgetField } from '@/lib/widget-config'
import { TextField, ToggleRow } from './controls'

const typeNames: Record<FieldType, string> = {
  text: 'Short text',
  textarea: 'Long text',
  phone: 'Phone',
  number: 'Number',
  date: 'Date',
  select: 'Dropdown',
  radio: 'Single choice',
  checkbox: 'Multiple choice',
  consent: 'Consent checkbox',
}
const hasOptions = (type: FieldType) => type === 'select' || type === 'radio' || type === 'checkbox'
const hasPlaceholder = (type: FieldType) => ['text', 'textarea', 'phone', 'number', 'select'].includes(type)

export function QuestionsPanel({ fields, onChange }: { fields: WidgetField[]; onChange: (update: (fields: WidgetField[]) => WidgetField[]) => void }) {
  const [open, setOpen] = React.useState<string | null>(null)
  const [dragging, setDragging] = React.useState<string | null>(null)
  const full = fields.length >= 20
  const patch = (id: string, next: Partial<WidgetField>) => onChange(current => current.map(field => field.id === id ? { ...field, ...next } : field))
  const move = (id: string, to: number) => onChange(current => {
    const from = current.findIndex(field => field.id === id)
    if (from < 0 || to < 0 || to >= current.length || from === to) return current
    const next = [...current]
    const [item] = next.splice(from, 1)
    next.splice(to, 0, item)
    return next
  })
  const insert = (field: WidgetField, at: number) => {
    onChange(current => [...current.slice(0, at), field, ...current.slice(at)])
    setOpen(field.id)
  }

  return (
    <div>
      <ul className="space-y-2">
        {fields.map((field, index) => {
          const expanded = open === field.id
          const status = field.hidden ? 'Hidden' : field.required ? 'Required' : 'Optional'
          return (
            <li key={field.id} className={`rounded-xl border bg-white ${dragging === field.id ? 'opacity-50' : ''}`} onDragOver={event => { if (dragging) event.preventDefault() }} onDrop={event => { event.preventDefault(); if (dragging) move(dragging, index); setDragging(null) }}>
              <div className="flex items-center" draggable onDragStart={event => { event.dataTransfer.setData('text/plain', field.id); setDragging(field.id) }} onDragEnd={() => setDragging(null)}>
                <GripVertical className="ml-2 size-4 shrink-0 cursor-grab text-muted-foreground" aria-hidden="true" />
                <button type="button" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : field.id)} className="flex min-h-14 min-w-0 flex-1 items-center gap-3 px-2 pr-3 text-left">
                  <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{field.label || 'Untitled question'}</span><span className="block text-xs text-muted-foreground">{field.system === 'email' ? 'Email' : typeNames[field.type]} · {status}</span></span>
                  <ChevronDown className={`size-4 shrink-0 text-muted-foreground transition-transform ${expanded ? 'rotate-180' : ''}`} />
                </button>
              </div>
              {expanded && (
                <div className="space-y-4 border-t p-4">
                  <TextField label="Question" value={field.label} maxLength={80} required onChange={label => patch(field.id, { label })} />
                  {!field.system && (
                    <label className="block text-sm font-medium">Answer type
                      <select className="mt-1.5 h-10 w-full rounded-[9px] border border-input bg-white px-3 text-sm" value={field.type} onChange={event => { const type = event.target.value as FieldType; patch(field.id, { type, options: hasOptions(type) && !field.options.length ? ['Option 1', 'Option 2'] : field.options }) }}>
                        {FIELD_TYPES.map(type => <option key={type} value={type}>{typeNames[type]}</option>)}
                      </select>
                    </label>
                  )}
                  {hasOptions(field.type) && (
                    <div>
                      <p className="text-sm font-medium">Options</p>
                      <div className="mt-1.5 space-y-2">
                        {field.options.map((option, at) => (
                          <div key={at} className="flex gap-1">
                            <Input aria-label={`Option ${at + 1}`} value={option} maxLength={80} onChange={event => patch(field.id, { options: field.options.map((item, position) => position === at ? event.target.value : item) })} />
                            <Button variant="ghost" size="icon" aria-label={`Remove option ${at + 1}`} disabled={field.options.length === 1} onClick={() => patch(field.id, { options: field.options.filter((_, position) => position !== at) })}><X /></Button>
                          </div>
                        ))}
                      </div>
                      <Button className="mt-2" variant="ghost" size="sm" disabled={field.options.length >= 20} onClick={() => patch(field.id, { options: [...field.options, `Option ${field.options.length + 1}`] })}><Plus />Add option</Button>
                    </div>
                  )}
                  {hasPlaceholder(field.type) && <TextField label="Placeholder" value={field.placeholder} maxLength={120} onChange={placeholder => patch(field.id, { placeholder })} />}
                  <TextField label="Help text" value={field.help} maxLength={200} onChange={help => patch(field.id, { help })} />
                  {field.system === 'phone' && <ToggleRow label="Ask for a phone number" checked={!field.hidden} onChange={shown => patch(field.id, { hidden: !shown, required: shown ? field.required : false })} />}
                  {field.system !== 'name' && field.system !== 'email' && !field.hidden && <ToggleRow label="Required" checked={field.required} onChange={required => patch(field.id, { required })} />}
                  {(field.system === 'name' || field.system === 'email') && <p className="text-xs text-muted-foreground">Always required, because every booking needs a contact.</p>}
                  <div className="flex gap-1 border-t pt-3">
                    <Button variant="ghost" size="icon" aria-label="Move up" disabled={index === 0} onClick={() => move(field.id, index - 1)}><ArrowUp /></Button>
                    <Button variant="ghost" size="icon" aria-label="Move down" disabled={index === fields.length - 1} onClick={() => move(field.id, index + 1)}><ArrowDown /></Button>
                    {!field.system && <>
                      <Button className="ml-auto" variant="ghost" size="icon" aria-label="Duplicate question" disabled={full} onClick={() => insert({ ...field, id: newFieldId(), label: `${field.label} copy`.slice(0, 80) }, index + 1)}><Copy /></Button>
                      <Button variant="ghost" size="icon" aria-label="Delete question" onClick={() => { onChange(current => current.filter(item => item.id !== field.id)); setOpen(null) }}><Trash2 /></Button>
                    </>}
                  </div>
                </div>
              )}
            </li>
          )
        })}
      </ul>
      <Button className="mt-3 w-full" variant="secondary" disabled={full} onClick={() => insert({ id: newFieldId(), type: 'text', label: 'New question', placeholder: '', help: '', required: false, options: [], hidden: false }, fields.length)}><Plus />Add question</Button>
      {full && <p className="mt-2 text-xs text-muted-foreground">You have reached the limit of 20 questions.</p>}
    </div>
  )
}
