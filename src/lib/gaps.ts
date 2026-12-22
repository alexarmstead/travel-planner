import { DAY_END, spansOn, type Span } from './spans'
import { toTime } from './times'
import type { Item, Place } from './types'

/** Free time on a day, as wall-clock times. */
export interface Gap {
  date: string
  from: string
  to: string
}

const MORNING = 9 * 60
const EVENING = 21.5 * 60
const LEAST = 120
/** Being at the airport before a flight. */
const CHECK_IN = 120

/** What is taken on each day: its timed plans, the time before landing on the first day, and from the way to the flight home on the last. */
export function takenOn(items: Item[], days: string[], places: Map<string, Place>, trip = { startDate: days[0], endDate: days.at(-1) }): Map<string, Span[]> {
  return new Map(days.map((date) => {
    const spans = spansOn(items, date, places)
    const flights = spans.filter((s) => s.type === 'flight')
    if (flights.length && date === trip.startDate) spans.push({ from: 0, to: flights[0].to })
    if (flights.length && date === trip.endDate) spans.push({ from: Math.max(0, flights.at(-1)!.from - CHECK_IN), to: DAY_END })
    return [date, spans]
  }))
}

/** Stretches of at least two hours between 9:00 and 21:30 with nothing timed in them. */
export function freeOn(date: string, taken: Span[]): Gap[] {
  const gaps: Gap[] = []
  let free = MORNING
  for (const { from, to } of [...taken, { from: EVENING, to: DAY_END }].sort((a, b) => a.from - b.from)) {
    const until = Math.min(from, EVENING)
    if (until - free >= LEAST) gaps.push({ date, from: toTime(free), to: toTime(until) })
    free = Math.max(free, to)
  }
  return gaps
}

export const freeStretches = (taken: Map<string, Span[]>): Gap[] => [...taken].flatMap(([date, spans]) => freeOn(date, spans))
