import { z } from 'zod'

export const FIELD_TYPES = ['text', 'textarea', 'phone', 'number', 'date', 'select', 'radio', 'checkbox', 'consent'] as const
export type FieldType = (typeof FIELD_TYPES)[number]

export const SYSTEM_FIELD_IDS = ['name', 'email', 'phone'] as const
export type SystemFieldId = (typeof SYSTEM_FIELD_IDS)[number]

const hex = z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Use a 6-digit hex colour.')

export const widgetFieldSchema = z.object({
  id: z.string().min(1).max(64),
  type: z.enum(FIELD_TYPES),
  label: z.string().trim().min(1).max(80),
  placeholder: z.string().max(120).default(''),
  help: z.string().max(200).default(''),
  required: z.boolean().default(false),
  options: z.array(z.string().trim().min(1).max(80)).max(20).default([]),
  hidden: z.boolean().default(false),
  system: z.enum(SYSTEM_FIELD_IDS).optional(),
})

export type WidgetField = z.infer<typeof widgetFieldSchema>

export const widgetConfigSchema = z.object({
  layout: z.enum(['side', 'banner', 'compact']).default('side'),
  accent: hex.default('#096550'),
  pageBackground: hex.default('#F6F8F7'),
  panelColor: hex.default('#FFFFFF'),
  font: z.enum(['inter', 'serif', 'system']).default('inter'),
  corners: z.enum(['rounded', 'soft', 'square']).default('rounded'),
  heading: z.string().trim().min(1).max(80).default('Book an appointment'),
  intro: z.string().max(200).default('Choose a service and a time that works for you.'),
  buttonLabel: z.string().trim().min(1).max(40).default('Continue'),
  showServiceDetails: z.boolean().default(true),
  showBranding: z.boolean().default(true),
  coverImagePath: z.string().max(240).nullable().default(null),
  coverPosition: z.enum(['center', 'top', 'bottom']).default('center'),
  serviceHeading: z.string().trim().min(1).max(80).default('Choose a service'),
  dateHeading: z.string().trim().min(1).max(80).default('Choose a date and time'),
  detailsHeading: z.string().trim().min(1).max(80).default('Your details'),
  detailsIntro: z.string().max(200).default('Enter the contact details of the adult attending.'),
  reviewHeading: z.string().trim().min(1).max(80).default('Review your booking'),
  continueLabel: z.string().trim().min(1).max(40).default('Continue'),
  reviewLabel: z.string().trim().min(1).max(40).default('Review booking'),
  confirmLabel: z.string().trim().min(1).max(40).default('Confirm booking'),
  fields: z.array(widgetFieldSchema).min(2).max(20),
  thankYouHeading: z.string().trim().min(1).max(120).default('Your {service} is booked, {name}.'),
  thankYouMessage: z.string().max(400).default('We look forward to seeing you at {business}.'),
  thankYouImagePath: z.string().max(240).nullable().default(null),
  showSummary: z.boolean().default(true),
  showReference: z.boolean().default(true),
  showCalendar: z.boolean().default(true),
  customButtonLabel: z.string().max(40).default(''),
  customButtonUrl: z.string().max(300).default(''),
  popupLabel: z.string().trim().min(1).max(40).default('Book an appointment'),
  popupColor: hex.default('#096550'),
  popupPlacement: z.enum(['inline', 'floating']).default('inline'),
})

export type WidgetConfig = z.infer<typeof widgetConfigSchema> & {
  coverImageUrl?: string | null
  thankYouImageUrl?: string | null
}

export type WidgetAnswer = {
  fieldId: string
  label: string
  type: FieldType
  value: string | string[] | boolean
}

export type LegacyWidget = {
  heading?: string | null
  button_label?: string | null
  accent?: string | null
  show_service_details?: boolean | null
  show_branding?: boolean | null
}

export function defaultFields(): WidgetField[] {
  return [
    { id: 'name', type: 'text', label: 'Full name', placeholder: '', help: '', required: true, options: [], hidden: false, system: 'name' },
    { id: 'email', type: 'text', label: 'Email address', placeholder: '', help: '', required: true, options: [], hidden: false, system: 'email' },
    { id: 'phone', type: 'phone', label: 'Phone number', placeholder: '', help: '', required: false, options: [], hidden: false, system: 'phone' },
  ]
}

export function defaultWidgetConfig(legacy?: LegacyWidget): WidgetConfig {
  return widgetConfigSchema.parse({
    heading: legacy?.heading || 'Book an appointment',
    buttonLabel: legacy?.button_label || 'Continue',
    accent: isHex(legacy?.accent) ? legacy!.accent : '#096550',
    showServiceDetails: legacy?.show_service_details ?? true,
    showBranding: legacy?.show_branding ?? true,
    popupColor: isHex(legacy?.accent) ? legacy!.accent : '#096550',
    fields: defaultFields(),
  })
}

export function isHex(value: string | null | undefined): value is string {
  return Boolean(value && /^#[0-9A-Fa-f]{6}$/.test(value))
}

function ensureSystemFields(fields: WidgetField[]): WidgetField[] {
  const next = [...fields]
  for (const system of SYSTEM_FIELD_IDS) {
    if (!next.some(field => field.system === system || field.id === system)) {
      const fallback = defaultFields().find(field => field.system === system)!
      next.unshift(fallback)
    }
  }
  return next.map(field => {
    if (field.system === 'name' || field.id === 'name') return { ...field, id: 'name', system: 'name' as const, type: 'text' as const, required: true, hidden: false }
    if (field.system === 'email' || field.id === 'email') return { ...field, id: 'email', system: 'email' as const, type: 'text' as const, required: true, hidden: false }
    if (field.system === 'phone' || field.id === 'phone') return { ...field, id: 'phone', system: 'phone' as const, type: 'phone' as const }
    return field
  })
}

function mediaUrl(value: unknown) {
  return typeof value === 'string' && value ? value : null
}

function cleanOptions(field: unknown) {
  if (!field || typeof field !== 'object') return field
  const options = (field as { options?: unknown }).options
  if (!Array.isArray(options)) return field
  return { ...field, options: options.map(item => String(item).trim()).filter(Boolean) }
}

function readFields(input: unknown, fallback: WidgetField[]) {
  if (!Array.isArray(input)) return fallback
  return input.slice(0, 20).flatMap(raw => {
    const field = cleanOptions(raw)
    const parsed = widgetFieldSchema.safeParse(field)
    if (parsed.success) return [parsed.data]
    const relabelled = widgetFieldSchema.safeParse({ ...(field as object), label: 'Untitled question' })
    return relabelled.success ? [relabelled.data] : []
  })
}

/** Reads a stored or half-edited config. An invalid value falls back on its own and never resets the others. */
export function normalizeWidgetConfig(input: unknown, legacy?: LegacyWidget): WidgetConfig {
  const base = defaultWidgetConfig(legacy)
  const source = input && typeof input === 'object' && !Array.isArray(input) ? input as Record<string, unknown> : {}
  const values: Record<string, unknown> = { ...base }
  for (const [key, schema] of Object.entries(widgetConfigSchema.shape)) {
    if (key === 'fields' || source[key] === undefined) continue
    const parsed = schema.safeParse(source[key])
    if (parsed.success) values[key] = parsed.data
  }
  return {
    ...(values as WidgetConfig),
    fields: ensureSystemFields(readFields(source.fields, base.fields)),
    coverImageUrl: mediaUrl(source.coverImageUrl),
    thankYouImageUrl: mediaUrl(source.thankYouImageUrl),
  }
}

const settingNames: Record<string, string> = {
  accent: 'Accent colour',
  pageBackground: 'Page background',
  panelColor: 'Panel colour',
  popupColor: 'Button colour',
  heading: 'Main heading',
  buttonLabel: 'Service step button',
  serviceHeading: 'Service step heading',
  dateHeading: 'Date step heading',
  detailsHeading: 'Details step heading',
  reviewHeading: 'Review step heading',
  continueLabel: 'Date step button',
  reviewLabel: 'Details step button',
  confirmLabel: 'Confirm button',
  thankYouHeading: 'Confirmation heading',
  popupLabel: 'Popup button text',
}

function describeIssue(issue: { code?: string; path: PropertyKey[] }) {
  const key = String(issue.path[0] ?? '')
  if (key === 'fields') return issue.path[2] === 'label' ? 'Give every question a label of up to 80 characters.' : 'Check the questions. One of them has an invalid value.'
  const name = settingNames[key] ?? 'One of the settings'
  if (issue.code === 'too_small') return `${name} cannot be empty.`
  if (issue.code === 'too_big') return `${name} is too long.`
  if (['accent', 'pageBackground', 'panelColor', 'popupColor'].includes(key)) return `${name} needs a 6-digit hex colour, such as #096550.`
  return `${name} is not valid.`
}

/** Checks a config before it is saved. Throws on an invalid value instead of replacing it. */
export function parseWidgetConfig(input: unknown, legacy?: LegacyWidget): WidgetConfig {
  const base = defaultWidgetConfig(legacy)
  const source = input && typeof input === 'object' && !Array.isArray(input) ? input as Record<string, unknown> : {}
  const fields = Array.isArray(source.fields) ? source.fields.map(cleanOptions) : base.fields
  const result = widgetConfigSchema.safeParse({ ...base, ...source, fields })
  if (!result.success) throw new Error(describeIssue(result.error.issues[0]))
  const checked = result.data
  if (checked.customButtonUrl && !/^https?:\/\//i.test(checked.customButtonUrl) && !/^\/(?!\/)/.test(checked.customButtonUrl)) {
    throw new Error('Use a full https link for the confirmation button.')
  }
  for (const field of checked.fields) {
    if ((field.type === 'select' || field.type === 'radio' || field.type === 'checkbox') && field.options.length === 0) {
      throw new Error(`Add at least one option to ${field.label}.`)
    }
  }
  return {
    ...checked,
    fields: ensureSystemFields(checked.fields),
    coverImageUrl: mediaUrl(source.coverImageUrl),
    thankYouImageUrl: mediaUrl(source.thankYouImageUrl),
  }
}

export function contrastText(hexColor: string) {
  const channel = (start: number) => {
    const part = Number.parseInt(hexColor.slice(start, start + 2), 16) / 255
    return part <= 0.03928 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4
  }
  const luminance = 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5)
  return 1.05 / (luminance + 0.05) >= 3.6 ? '#FFFFFF' : '#172D28'
}

export function interpolate(template: string, values: Record<string, string>) {
  return template.replace(/\{(name|service|date|time|business)\}/g, (_, key: string) => values[key] ?? '')
}

export function publicMediaUrl(path: string | null | undefined) {
  if (!path) return null
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL
  return base ? `${base}/storage/v1/object/public/widget-media/${path}` : null
}

function asString(value: unknown) {
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (Array.isArray(value)) return value.map(item => String(item)).join(', ')
  if (value == null) return ''
  return String(value).trim()
}

export function contactFromAnswers(config: WidgetConfig, raw: Record<string, unknown>) {
  const name = asString(raw.name)
  const email = asString(raw.email)
  const phoneField = config.fields.find(field => field.system === 'phone')
  const phone = phoneField?.hidden ? '' : asString(raw.phone)
  return { name, email, phone }
}

export function validateAnswers(config: WidgetConfig, raw: Record<string, unknown> | null | undefined, options?: { requireCustom?: boolean }) {
  const values = raw ?? {}
  const { name, email, phone } = contactFromAnswers(config, values)
  if (!name) return { ok: false as const, message: 'Enter a full name.' }
  if (!/^\S+@\S+\.\S+$/.test(email)) return { ok: false as const, message: 'Enter a complete email address.' }
  const phoneField = config.fields.find(field => field.system === 'phone')
  if (phoneField && !phoneField.hidden && phoneField.required && !phone) {
    return { ok: false as const, message: `Enter ${phoneField.label.toLowerCase()}.` }
  }

  const answers: WidgetAnswer[] = []
  const requireCustom = options?.requireCustom !== false
  for (const field of config.fields) {
    if (field.system || field.hidden) continue
    const value = values[field.id]
    if (field.type === 'consent') {
      const checked = value === true || value === 'true' || value === 'Yes'
      if (requireCustom && field.required && !checked) return { ok: false as const, message: `Tick “${field.label}” to continue.` }
      if (checked || field.required) answers.push({ fieldId: field.id, label: field.label, type: field.type, value: checked })
      continue
    }
    if (field.type === 'checkbox') {
      const selected = Array.isArray(value) ? value.map(item => String(item)).filter(Boolean) : asString(value) ? [asString(value)] : []
      if (requireCustom && field.required && selected.length === 0) return { ok: false as const, message: `Choose an answer for “${field.label}”.` }
      if (selected.some(item => !field.options.includes(item))) return { ok: false as const, message: `Choose a listed option for “${field.label}”.` }
      if (selected.length) answers.push({ fieldId: field.id, label: field.label, type: field.type, value: selected })
      continue
    }
    const text = asString(value)
    if (requireCustom && field.required && !text) return { ok: false as const, message: `Answer “${field.label}” to continue.` }
    if (!text) continue
    if ((field.type === 'select' || field.type === 'radio') && !field.options.includes(text)) {
      return { ok: false as const, message: `Choose a listed option for “${field.label}”.` }
    }
    if (field.type === 'number' && !/^-?\d+(\.\d+)?$/.test(text)) return { ok: false as const, message: `Enter a number for “${field.label}”.` }
    if (field.type === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(text)) return { ok: false as const, message: `Enter a date for “${field.label}”.` }
    answers.push({ fieldId: field.id, label: field.label, type: field.type, value: text })
  }
  return { ok: true as const, name, email, phone, answers }
}

export function newFieldId() {
  return `field-${Math.random().toString(36).slice(2, 10)}`
}
