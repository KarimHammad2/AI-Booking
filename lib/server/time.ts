export function nowUtc() {
  const frozen = process.env.DAYMARK_TEST_NOW
  return frozen ? new Date(frozen) : new Date()
}

export function pad(value: number) {
  return String(value).padStart(2, '0')
}

export function toMinutes(value: string) {
  const [hour, minute] = value.split(':').map(Number)
  return hour * 60 + minute
}

export function fromMinutes(value: number) {
  return `${pad(Math.floor(value / 60))}:${pad(value % 60)}`
}

function partsInZone(date: Date, timeZone: string) {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  })
  const parts = Object.fromEntries(formatter.formatToParts(date).map(part => [part.type, part.value]))
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    second: Number(parts.second),
  }
}

export function zonedLocalToUtc(date: string, time: string, timeZone: string) {
  const [year, month, day] = date.split('-').map(Number)
  const [hour, minute] = time.split(':').map(Number)
  const utcGuess = Date.UTC(year, month - 1, day, hour, minute, 0)
  let instant = utcGuess
  for (let i = 0; i < 3; i += 1) {
    const parts = partsInZone(new Date(instant), timeZone)
    const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second)
    instant += utcGuess - asUtc
  }
  const resolved = new Date(instant)
  const check = partsInZone(resolved, timeZone)
  if (check.year !== year || check.month !== month || check.day !== day || check.hour !== hour || check.minute !== minute) {
    return null
  }
  return resolved
}

export function formatInZone(date: Date, timeZone: string) {
  const parts = partsInZone(date, timeZone)
  return {
    date: `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`,
    time: `${pad(parts.hour)}:${pad(parts.minute)}`,
  }
}

export function weekdayInZone(date: string, timeZone: string) {
  const noon = zonedLocalToUtc(date, '12:00', timeZone)
  if (!noon) return 0
  const weekday = new Intl.DateTimeFormat('en-GB', { timeZone, weekday: 'short' }).format(noon)
  return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(weekday)
}

export function addDays(date: string, days: number) {
  const value = new Date(`${date}T12:00:00Z`)
  value.setUTCDate(value.getUTCDate() + days)
  return value.toISOString().slice(0, 10)
}

export function isoWithOffset(date: Date, timeZone: string) {
  const local = formatInZone(date, timeZone)
  const utc = date.getTime()
  const asLocal = zonedLocalToUtc(local.date, local.time, timeZone)
  const offsetMinutes = asLocal ? Math.round((asLocal.getTime() - Date.UTC(
    Number(local.date.slice(0, 4)),
    Number(local.date.slice(5, 7)) - 1,
    Number(local.date.slice(8, 10)),
    Number(local.time.slice(0, 2)),
    Number(local.time.slice(3, 5)),
  )) / -60000) : 0
  void utc
  const sign = offsetMinutes >= 0 ? '+' : '-'
  const abs = Math.abs(offsetMinutes)
  return `${local.date}T${local.time}:00${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`
}
