import { hoursLine, isOpen, knowsHours, opensOn, weekdayName, windowsOn, type Hours } from './hours'
import { addDays } from './dates'
import { formatTime, toMinutes, toTime } from './times'
import type { ItemFields } from './types'
import { lengthMinutes } from './zones'

export interface OpenText {
  text: string
  open: boolean
}
const DAY = 1440
const WEEK = 7 * DAY

/** "Open until 9:00 PM" or "Closed now, opens 5:00 PM", by the clock where the place is. */
export function openNow(hours: Hours, { date, time }: { date: string; time: string }): OpenText | undefined {
  if (!knowsHours(hours)) return undefined
  if (hours.closedForGood) return { text: 'Permanently closed', open: false }
  if (hours.periods.some((p) => !p.close)) return { text: 'Always open', open: true }
  const now = new Date(`${date}T00:00:00Z`).getUTCDay() * DAY + toMinutes(time)
  for (const { open, close } of hours.periods) {
    const from = open.day * DAY + open.hour * 60 + open.minute
    const length = (close!.day * DAY + close!.hour * 60 + close!.minute - from + WEEK) % WEEK
    if ((now - from + WEEK) % WEEK < length) return { text: `Open until ${clock(close!)}`, open: true }
  }
  const next = opensOn(hours, date).find((t) => t > time)
  if (next) return { text: `Closed now, opens ${formatTime(next)}`, open: false }
  for (let ahead = 1; ahead <= 7; ahead++) {
    const day = addDays(date, ahead)
    const [first] = opensOn(hours, day)
    if (first) return { text: `Closed now, opens ${ahead === 1 ? 'tomorrow' : weekdayName(day)} ${formatTime(first)}`, open: false }
  }
  return { text: 'Closed now', open: false }
}

const clock = ({ hour, minute }: { hour: number; minute: number }) => formatTime(toTime(hour * 60 + minute))

/** The hours on the day of a plan, with `open` false when the plan falls outside them. */
export function openForPlan(hours: Hours, { type, start, end }: Pick<ItemFields, 'type' | 'start' | 'end'>): OpenText | undefined {
  // People come and go from a hotel at any hour.
  if (!knowsHours(hours) || (type === 'stay' && !hours.closedForGood)) return undefined
  if (hours.closedForGood) return { text: 'Permanently closed', open: false }
  const day = weekdayName(start.date)
  if (start.time && !isOpen(hours, start.date, start.time, 1)) {
    const line = hoursLine(hours, start.date)
    const shutAllDay = windowsOn(hours, start.date) === 'closed'
    return { text: shutAllDay ? `Closed on ${day}s` : `Closed at ${formatTime(start.time)}, open ${line}`, open: false }
  }
  if (!start.time) {
    if (windowsOn(hours, start.date) === 'closed') return { text: `Closed on ${day}s`, open: false }
    return { text: `Open ${hoursLine(hours, start.date)} on ${day}`, open: true }
  }
  const minutes = lengthMinutes(start, end)
  if (minutes && minutes > 0 && !isOpen(hours, start.date, start.time, minutes)) {
    return { text: `Closes before this ends, open ${hoursLine(hours, start.date)}`, open: false }
  }
  return { text: `Open ${hoursLine(hours, start.date)} on ${day}`, open: true }
}
