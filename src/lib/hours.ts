import { toMinutes, toTime } from './times'

interface Point {
  day: number
  hour: number
  minute: number
}
/** A stretch of the week a place is open. Days count from Sunday as 0. No close means always open. */
export interface Period {
  open: Point
  close?: Point
}
export interface Hours {
  periods: Period[]
  /** One line per weekday, as Google Maps words them. */
  text: string[]
  closedForGood?: boolean
}

const WEEK = 10080
const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const at = (p: Point) => p.day * 1440 + p.hour * 60 + p.minute
export const weekday = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay()
export const weekdayName = (date: string) => names[weekday(date)]

/** False when nothing is known, and then nothing may be ruled out. */
export const knowsHours = (hours: Hours | undefined): hours is Hours => Boolean(hours && (hours.periods.length || hours.closedForGood))

/** True when the place is open from that time for that many minutes. */
export function isOpen(hours: Hours, date: string, time: string, minutes: number): boolean {
  if (hours.closedForGood) return false
  const start = weekday(date) * 1440 + toMinutes(time)
  return hours.periods.some(({ open, close }) => {
    if (!close) return true
    const from = at(open)
    const to = at(close) > from ? at(close) : at(close) + WEEK
    return [start, start + WEEK].some((s) => s >= from && s + minutes <= to)
  })
}

/** When the place opens on that date, earliest first. */
export const opensOn = (hours: Hours, date: string) =>
  hours.periods.filter((p) => p.open.day === weekday(date)).map((p) => toTime(p.open.hour * 60 + p.open.minute)).sort()

/** "11:00-17:00, 18:00-22:00", "all day" or "closed", for the assistant. */
export function windowsOn(hours: Hours, date: string): string {
  if (hours.closedForGood) return 'closed'
  if (hours.periods.some((p) => !p.close)) return 'all day'
  const clock = (p: Point) => toTime(p.hour * 60 + p.minute)
  return hours.periods.filter((p) => p.open.day === weekday(date)).map((p) => `${clock(p.open)}-${clock(p.close!)}`).join(', ') || 'closed'
}

/** That weekday's line, without the weekday. */
export function hoursLine(hours: Hours, date: string): string {
  if (hours.closedForGood) return 'Permanently closed'
  const line = hours.text.find((t) => t.startsWith(weekdayName(date)))
  return line ? line.slice(line.indexOf(':') + 1).trim() : ''
}
