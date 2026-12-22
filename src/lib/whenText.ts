import { daysBetween, formatDay } from './dates'
import { formatTime } from './times'
import type { ItemFields } from './types'

/** "Fri, Apr 9, 7:00 PM to 8:30 PM", or "Thu, Apr 8 to Sun, Apr 11 (3 nights)" for a stay. */
export function whenText({ type, start, end }: Pick<ItemFields, 'type' | 'start' | 'end'>): string {
  const nights = daysBetween(start.date, end.date)
  if (type === 'stay') return `${formatDay(start.date)} to ${formatDay(end.date)}${nights > 0 ? ` (${nights} ${nights === 1 ? 'night' : 'nights'})` : ''}`
  const from = [formatDay(start.date), start.time && formatTime(start.time)].filter(Boolean).join(', ')
  const to = [nights !== 0 && formatDay(end.date), end.time && formatTime(end.time)].filter(Boolean).join(', ')
  return to ? `${from} to ${to}` : from
}
