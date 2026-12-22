import { daysBetween } from './dates'
import { formatTime } from './times'
import type { Item } from './types'
import { instant, wallClock } from './zones'

const LATE_MS = 15 * 60_000

/** The plan to be on time for: the next timed one that starts today, or began a few minutes ago. */
export function nextPlan(items: Item[], now: number): Item | undefined {
  return items
    .filter((i) => i.start.time && i.type !== 'stay' && i.type !== 'note' && instant(i.start) > now - LATE_MS)
    .filter((i) => wallClock(now, i.start.tz).date === i.start.date)
    .sort((a, b) => instant(a.start) - instant(b.start))[0]
}

/** When to set out, on the clock of the plan. */
export const leaveBy = ({ start }: Item, minutes: number) => formatTime(wallClock(instant(start) - minutes * 60_000, start.tz).time)

/** "Tomorrow", "In 12 days", "In 15 weeks", "Day 2 of 4", or nothing once it is over. */
export function countdown(start: string, end: string, today: string): string {
  const days = daysBetween(today, start)
  if (today > end) return ''
  if (days <= 0) return `Day ${1 - days} of ${daysBetween(start, end) + 1}`
  if (days === 1) return 'Tomorrow'
  return days < 21 ? `In ${days} days` : days < 120 ? `In ${Math.round(days / 7)} weeks` : `In ${Math.round(days / 30.4)} months`
}
