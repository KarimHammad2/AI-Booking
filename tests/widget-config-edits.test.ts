import { describe, expect, it } from 'vitest'
import { defaultWidgetConfig, normalizeWidgetConfig, parseWidgetConfig } from '@/lib/widget-config'

describe('editing a widget config', () => {
  it('keeps the resolved image URLs', () => {
    const config = normalizeWidgetConfig({
      ...defaultWidgetConfig(),
      coverImagePath: 'a/cover.png',
      coverImageUrl: 'https://media.example/a/cover.png',
      thankYouImageUrl: 'https://media.example/a/thanks.png',
    })
    expect(config.coverImageUrl).toBe('https://media.example/a/cover.png')
    expect(config.thankYouImageUrl).toBe('https://media.example/a/thanks.png')
  })

  it('keeps every other setting while one value is incomplete', () => {
    const config = normalizeWidgetConfig({ ...defaultWidgetConfig(), layout: 'banner', heading: 'Visit us', accent: '#09' })
    expect(config.layout).toBe('banner')
    expect(config.heading).toBe('Visit us')
    expect(config.accent).toBe('#096550')
  })

  it('keeps custom fields while one label is empty', () => {
    const base = defaultWidgetConfig()
    const field = { id: 'field-1', type: 'text' as const, label: '', placeholder: '', help: '', required: false, options: [], hidden: false }
    const config = normalizeWidgetConfig({ ...base, fields: [...base.fields, field] })
    expect(config.fields.map(item => item.id)).toContain('field-1')
  })

  it('refuses to save an invalid value instead of saving defaults', () => {
    expect(() => parseWidgetConfig({ ...defaultWidgetConfig(), layout: 'banner', heading: '' })).toThrow()
    expect(() => parseWidgetConfig({ ...defaultWidgetConfig(), accent: '#09' })).toThrow()
  })
})
