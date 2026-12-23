export const TIME_FORMATS = ['24 hours', '12 hours'] as const
export const DISPLAY_LANGUAGES = ['English (UK)'] as const

export function isValidTimeZone(value: string) {
  try {
    Intl.DateTimeFormat('en-GB', { timeZone: value })
    return true
  } catch {
    return false
  }
}

export function listTimeZones() {
  const zones = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : ['Europe/London', 'Europe/Dublin', 'Europe/Paris', 'America/New_York', 'UTC']
  return ['Europe/London', ...zones.filter(zone => zone !== 'Europe/London')]
}
