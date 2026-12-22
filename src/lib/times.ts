import { addDays } from './dates'
import type { When } from './types'

const DAY_MIN = 1440

export function toMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number)
  return h * 60 + m
}

export function toTime(minutes: number): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`
}

/** 14:05 becomes 2:05 PM. */
export function formatTime(time: string): string {
  const [h, m] = time.split(':')
  return `${Number(h) % 12 || 12}:${m} ${Number(h) < 12 ? 'AM' : 'PM'}`
}

/** Moves on the wall clock, rolling into the next or previous day. Minutes do nothing without a time. */
export function shiftWhen(when: When, days: number, minutes = 0): When {
  if (!when.time) return { ...when, date: addDays(when.date, days) }
  const total = toMinutes(when.time) + minutes
  const roll = Math.floor(total / DAY_MIN)
  return { ...when, date: addDays(when.date, days + roll), time: toTime(total - roll * DAY_MIN) }
}
