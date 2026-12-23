import tzLookup from '@photostructure/tz-lookup'
import type { LatLng, When } from './types'

const formats = new Map<string, Intl.DateTimeFormat>()

function zoneFormat(tz: string) {
  let format = formats.get(tz)
  if (!format) {
    format = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
    })
    formats.set(tz, format)
  }
  return format
}

function offsetMs(utcMs: number, tz: string) {
  const part = Object.fromEntries(zoneFormat(tz).formatToParts(utcMs).map((p) => [p.type, Number(p.value)]))
  return Date.UTC(part.year, part.month - 1, part.day, part.hour, part.minute) - utcMs
}

/** The instant of a wall-clock time. The second pass settles times near a clock change. */
export function instant({ date, time, tz }: When): number {
  const wall = Date.parse(`${date}T${time}:00Z`)
  return wall - offsetMs(wall - offsetMs(wall, tz), tz)
}

/** The date and time a moment has on the wall clock of a zone. */
export function wallClock(utcMs: number, tz: string): { date: string; time: string } {
  const [date, time] = new Date(utcMs + offsetMs(utcMs, tz)).toISOString().split('T')
  return { date, time: time.slice(0, 5) }
}

/** Real elapsed minutes, or null unless both times are known. */
export const lengthMinutes = (start: When, end: When) =>
  start.time && end.time ? Math.round((instant(end) - instant(start)) / 60_000) : null

/** The wall-clock time so many minutes later, or earlier, in the same zone. */
export const shiftWhen = (when: When, minutes: number): When => ({ ...wallClock(instant(when) + minutes * 60_000, when.tz), tz: when.tz })

export function formatLength(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return [h && `${h}h`, m && `${m}m`].filter(Boolean).join(' ') || '0m'
}

export const deviceZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone

export const zoneAt = ({ lat, lng }: LatLng) => tzLookup(lat, lng)
