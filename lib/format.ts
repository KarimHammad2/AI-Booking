import { addMinutes } from '@/lib/availability'

export function isoDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function formatLongDate(date: string) {
  return new Date(`${date}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
}

export function formatShortDate(date: string) {
  return new Date(`${date}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
}

export function formatDayMonth(date: string) {
  return new Date(`${date}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
}

export function formatClock(time: string, timeFormat: '24 hours' | '12 hours' = '24 hours') {
  if (timeFormat !== '12 hours') return time
  const [hourText, minute] = time.split(':')
  const hour = Number(hourText)
  if (!Number.isFinite(hour) || minute == null) return time
  const suffix = hour >= 12 ? 'pm' : 'am'
  const hour12 = hour % 12 || 12
  return `${hour12}:${minute} ${suffix}`
}

export function formatRange(time: string, duration: number, timeFormat: '24 hours' | '12 hours' = '24 hours') {
  return `${formatClock(time, timeFormat)} – ${formatClock(addMinutes(time, duration), timeFormat)}`
}

export function initials(name: string) {
  return name.split(' ').filter(Boolean).slice(0, 2).map(part => part[0]?.toUpperCase() ?? '').join('')
}

export function relativeDayLabel(date: string, today = '2027-01-19') {
  if (date === today) return 'Today'
  const next = new Date(`${today}T12:00:00`)
  next.setDate(next.getDate() + 1)
  const tomorrow = next.toISOString().slice(0, 10)
  if (date === tomorrow) return 'Tomorrow'
  return formatShortDate(date)
}

const avatarTones = [
  'bg-[#FCEDE2] text-[#95512D]',
  'bg-[#E7F0FD] text-[#3A6193]',
  'bg-[#EEEBFC] text-[#6853B2]',
  'bg-[#E6F3EF] text-[#1A705B]',
  'bg-[#F8E8F4] text-[#8A3D72]',
]

export function avatarTone(name: string) {
  const code = name.split('').reduce((sum, char) => sum + char.charCodeAt(0), 0)
  return avatarTones[code % avatarTones.length]
}
