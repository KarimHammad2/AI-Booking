import { describe, expect, it } from 'vitest'
import { defaultWidgetConfig, interpolate, normalizeWidgetConfig, parseWidgetConfig, validateAnswers } from '@/lib/widget-config'

describe('widget config', () => {
  it('keeps the current look when no custom config is stored', () => {
    const config = defaultWidgetConfig({ heading: 'Book a visit', button_label: 'Next', accent: '#2F80ED', show_service_details: false, show_branding: true })
    expect(config.heading).toBe('Book a visit')
    expect(config.buttonLabel).toBe('Next')
    expect(config.accent).toBe('#2F80ED')
    expect(config.layout).toBe('side')
    expect(config.fields.map(field => field.id)).toEqual(['name', 'email', 'phone'])
  })

  it('restores required name and email fields if they are missing', () => {
    const config = normalizeWidgetConfig({ fields: [{ id: 'notes', type: 'textarea', label: 'Notes', placeholder: '', help: '', required: false, options: [], hidden: false }] })
    expect(config.fields.some(field => field.system === 'name' && field.required)).toBe(true)
    expect(config.fields.some(field => field.system === 'email' && field.required)).toBe(true)
  })

  it('rejects incomplete answers and stores labels with valid ones', () => {
    const config = parseWidgetConfig({
      ...defaultWidgetConfig(),
      fields: [
        ...defaultWidgetConfig().fields,
        { id: 'child', type: 'text', label: 'Child name', placeholder: '', help: '', required: true, options: [], hidden: false },
      ],
    })
    expect(validateAnswers(config, { name: 'Alex', email: 'alex@example.com' }).ok).toBe(false)
    const checked = validateAnswers(config, { name: 'Alex Morgan', email: 'alex@example.com', child: 'Sam' })
    expect(checked.ok).toBe(true)
    if (checked.ok) expect(checked.answers).toEqual([{ fieldId: 'child', label: 'Child name', type: 'text', value: 'Sam' }])
  })

  it('fills thank-you placeholders', () => {
    expect(interpolate('Your {service} is booked, {name}.', { service: 'tour', name: 'Alex', date: '', time: '', business: '' })).toBe('Your tour is booked, Alex.')
  })
})
