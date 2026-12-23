import { describe, expect, it } from 'vitest'
import { csvEscape } from '../lib/server/analytics'

describe('CSV export', () => {
  it('protects spreadsheet formulas and quotes values', () => {
    expect(csvEscape('=1+1')).toBe(`"'=1+1"`)
    expect(csvEscape('plain')).toBe('"plain"')
    expect(csvEscape('say "hello"')).toBe('"say ""hello"""')
  })
})
