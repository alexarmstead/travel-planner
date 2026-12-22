// Trip dates are plain YYYY-MM-DD strings. All math runs in UTC so that daylight
// saving and the device's own time zone can never move a day.
const DAY_MS = 86_400_000

const toMs = (iso: string) => Date.parse(`${iso}T00:00:00Z`)
const toIso = (ms: number) => new Date(ms).toISOString().slice(0, 10)

/** True for a real date in a sensible year; half-typed years such as 0002 are not. */
export function isTripDate(value: string): boolean {
  if (!/^2[01]\d\d-\d\d-\d\d$/.test(value)) return false
  const ms = toMs(value)
  return !Number.isNaN(ms) && toIso(ms) === value
}

export const addDays = (iso: string, days: number) => toIso(toMs(iso) + days * DAY_MS)

export const daysBetween = (from: string, to: string) =>
  Math.round((toMs(to) - toMs(from)) / DAY_MS)

/** Every date of the trip, first and last included. */
export function tripDays(start: string, end: string): string[] {
  const count = daysBetween(start, end) + 1
  return Array.from({ length: Math.max(0, count) }, (_, i) => addDays(start, i))
}

/** Moving the start keeps the trip's length, as calendars do. */
export function moveStart(start: string, end: string, newStart: string) {
  return { startDate: newStart, endDate: addDays(newStart, daysBetween(start, end)) }
}

export function todayIso(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

const format = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...options })

const range = format({ month: 'short', day: 'numeric', year: 'numeric' })
const shortWeekday = format({ weekday: 'short' })
const day = format({ weekday: 'short', month: 'short', day: 'numeric' })

export const formatRange = (start: string, end: string) =>
  range.formatRange(toMs(start), toMs(end)).replace(/\u2009/g, ' ')
export const formatShortWeekday = (iso: string) => shortWeekday.format(toMs(iso))
/** Mon, Mar 29 */
export const formatDay = (iso: string) => day.format(toMs(iso))
export const dayNumber = (iso: string) => Number(iso.slice(8))
