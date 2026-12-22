import { addDays } from './dates'
import type { Item, Place } from './types'
import { instant } from './zones'

const escape = (text: string) => text.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1')
const day = (date: string) => date.replaceAll('-', '')
const utc = (ms: number) => new Date(ms).toISOString().replace(/[-:]|\.\d+/g, '')
/** Lines over 75 bytes are folded, as the format requires. */
const fold = (line: string) => line.match(/.{1,73}/gu)!.join('\r\n ')

/**
 * The trip as a calendar file. Timed plans are exact moments, so every calendar shows them right;
 * plans without a time, and stays, are whole days. Prices are never included.
 */
export function buildIcs(tripName: string, items: Item[], places: Map<string, Place>, titleOf: (item: Item) => string, now = Date.now()): string {
  const events = items.filter((i) => i.type !== 'note' || i.title).map((item) => {
    const { start, end, type } = item
    const place = places.get(item.placeId)
    const timed = start.time !== '' && type !== 'stay'
    const from = timed ? `DTSTART:${utc(instant(start))}` : `DTSTART;VALUE=DATE:${day(start.date)}`
    const until = timed
      ? `DTEND:${utc(end.time ? Math.max(instant(end), instant(start)) : instant(start) + 3_600_000)}`
      : `DTEND;VALUE=DATE:${day(type === 'stay' ? (end.date > start.date ? end.date : addDays(start.date, 1)) : addDays(end.date >= start.date ? end.date : start.date, 1))}`
    const tentative = item.status === 'tentative'
    const notes = [item.flightNumber, item.roomType, item.inclusions && `Included: ${item.inclusions}`, item.confirmation && `Confirmation: ${item.confirmation}`, item.notes].filter(Boolean).join('\n')
    return [
      'BEGIN:VEVENT',
      `UID:${item.id}@trips`,
      `DTSTAMP:${utc(now)}`,
      from,
      until,
      `SUMMARY:${escape(titleOf(item) + (tentative ? ' (tentative)' : ''))}`,
      `STATUS:${tentative ? 'TENTATIVE' : 'CONFIRMED'}`,
      place && `LOCATION:${escape([place.name, place.address].filter(Boolean).join(', '))}`,
      notes && `DESCRIPTION:${escape(notes)}`,
      'END:VEVENT',
    ].filter(Boolean)
  })
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Trips//EN', 'CALSCALE:GREGORIAN', `X-WR-CALNAME:${escape(tripName)}`, ...events.flat(), 'END:VCALENDAR']
    .map((line) => fold(line as string)).join('\r\n') + '\r\n'
}
