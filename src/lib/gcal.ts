import { addDays } from './dates'
import type { Item, Place } from './types'
import { instant, wallClock } from './zones'

/** A plan as Google Calendar gets it. Prices are never sent. */
export interface CalendarEvent {
  id: string
  title: string
  allDay: boolean
  start: string
  end: string
  tentative: boolean
  location: string
  notes: string
}

const iso = (ms: number) => new Date(ms).toISOString().replace('.000', '')

export function toEvents(items: Item[], places: Map<string, Place>, titleOf: (item: Item) => string): CalendarEvent[] {
  return items.filter((i) => i.type !== 'note' || i.title).map((item) => {
    const { start, end, type } = item
    const place = places.get(item.placeId)
    const allDay = !start.time || type === 'stay'
    const lastDay = end.date > start.date ? end.date : start.date
    const tentative = item.status === 'tentative'
    return {
      id: item.id,
      title: titleOf(item) + (tentative ? ' (tentative)' : ''),
      allDay,
      start: allDay ? start.date : iso(instant(start)),
      // A stay ends on its check-out day; any other whole-day plan includes its last day.
      end: allDay ? (type === 'stay' && end.date > start.date ? end.date : addDays(lastDay, 1)) : iso(end.time ? Math.max(instant(end), instant(start)) : instant(start) + 3_600_000),
      tentative,
      location: place ? [place.name, place.address].filter(Boolean).join(', ') : '',
      notes: [item.flightNumber, item.roomType, item.inclusions && `Included: ${item.inclusions}`, item.confirmation && `Confirmation: ${item.confirmation}`, item.notes].filter(Boolean).join('\n'),
    }
  })
}

/** One of a person's own Google Calendar events, as the Worker reports it. */
export interface BusyEvent {
  title: string
  allDay: boolean
  start: string
  end: string
}
export interface BusyFields {
  name: string
  events: BusyEvent[]
}
export interface BusyRow {
  key: string
  who: string
  title: string
  /** Local start and end on this day, or empty for all day. */
  time: string
  endTime: string
}

const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

/** Leaves out events that only repeat something already planned that day: "Stay at Hill Hotel" beside the Hill Hotel stay. */
export function withoutPlanned<T extends { title: string }>(rows: T[], planned: string[]): T[] {
  const names = planned.map(plain).filter((name) => name.length > 3)
  // Either may be the longer: "Stay at Hill Hotel" holds the plan's name, and "Hill Hotel, by the Sea" holds the event's.
  const within = (inner: string, outer: string) => inner.length > 3 && ` ${outer} `.includes(` ${inner} `)
  return rows.filter((row) => {
    const title = plain(row.title)
    const what = title.replace(/^(stay at|check in at|check in|reservation at|dinner at|lunch at) /, '')
    return !names.some((name) => within(name, title) || within(what, name))
  })
}

/** The events to show on a day, in the zone people are in that day. */
export function busyOnDay(people: (BusyFields & { id: string })[], day: string, tz: string): BusyRow[] {
  return people.flatMap(({ id, name, events }) =>
    events.flatMap((event, i): BusyRow[] => {
      const row = { key: `${id}-${i}`, who: name, title: event.title }
      if (event.allDay) return event.start <= day && day < event.end ? [{ ...row, time: '', endTime: '' }] : []
      const [from, to] = [wallClock(Date.parse(event.start), tz), wallClock(Date.parse(event.end), tz)]
      return from.date === day ? [{ ...row, time: from.time, endTime: to.date === day ? to.time : '' }] : []
    }),
  ).sort((a, b) => a.time.localeCompare(b.time))
}
