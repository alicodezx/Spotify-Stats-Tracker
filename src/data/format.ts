const durationFormatter = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 })
const integerFormatter = new Intl.NumberFormat('en-US')
const compactFormatter = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })
const dateFormatter = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' })
const dateTimeFormatter = new Intl.DateTimeFormat('en-US', {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'UTC',
  timeZoneName: 'short',
})
const localDateTimeFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

export function formatDuration(ms: number, compact = false): string {
  if (!Number.isFinite(ms) || ms <= 0) return '0 min'
  const minutes = ms / 60_000
  if (minutes < 1) return '<1 min'
  if (minutes < 60) return `${Math.round(minutes)} min`
  const hours = minutes / 60
  if (hours < 24) return `${durationFormatter.format(hours)} hr`
  const days = hours / 24
  if (compact) return `${durationFormatter.format(days)} days`
  const wholeDays = Math.floor(days)
  const remainingHours = Math.round(hours - wholeDays * 24)
  return remainingHours ? `${integerFormatter.format(wholeDays)}d ${remainingHours}h` : `${integerFormatter.format(wholeDays)} days`
}

export function formatHours(ms: number): string {
  return `${durationFormatter.format(ms / 3_600_000)} hr`
}

export function formatNumber(value: number, compact = false): string {
  return (compact && Math.abs(value) >= 10_000 ? compactFormatter : integerFormatter).format(value)
}

export function formatPercent(value: number, digits = 1): string {
  return `${(value * 100).toFixed(digits)}%`
}

export function formatDate(date?: Date): string {
  return date && !Number.isNaN(date.getTime()) ? dateFormatter.format(date) : 'Unavailable'
}

export function formatDateTime(date?: Date): string {
  if (!date || Number.isNaN(date.getTime())) return 'Unavailable'
  const parts = dateTimeFormatter.formatToParts(date)
  const zoneIndex = parts.findIndex((part) => part.type === 'timeZoneName')
  if (zoneIndex > 0 && parts[zoneIndex - 1].type === 'literal') {
    parts[zoneIndex - 1] = { ...parts[zoneIndex - 1], value: parts[zoneIndex - 1].value.replace(/\s+$/, '\u00a0') }
  }
  return parts.map((part) => part.value).join('')
}

export function formatLocalDateTime(date: Date | string): string {
  const value = typeof date === 'string' ? new Date(date) : date
  return Number.isNaN(value.getTime()) ? 'Unavailable' : localDateTimeFormatter.format(value)
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '—'
  const units = ['B', 'KB', 'MB', 'GB']
  const exponent = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
  return `${durationFormatter.format(bytes / 1024 ** exponent)} ${units[exponent]}`
}

export function formatClockHour(hour: number): string {
  if (hour === 0) return '12 AM'
  if (hour === 12) return '12 PM'
  return hour > 12 ? `${hour - 12} PM` : `${hour} AM`
}

export function sentenceCase(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/^./, (letter) => letter.toUpperCase())
}

export function truncate(value: string, length = 80): string {
  return value.length > length ? `${value.slice(0, length - 1)}…` : value
}

export function safeString(value: unknown): string | undefined {
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  return undefined
}
