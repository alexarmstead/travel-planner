import { defaultMinutes, hasTwoPlaces, itemsOnDay } from './items'
import { toMinutes } from './times'
import { kmBetween } from './travel'
import type { Item, ItemType, LatLng, Place } from './types'

/** A stretch of a day that is taken, in minutes from midnight. */
export interface Span {
  from: number
  to: number
  /** Where it begins and where it leaves people, when that is known. */
  at?: LatLng
  out?: LatLng
  item?: Item
  type?: ItemType
}

export const DAY_END = 1440

/** The timed plans of a day. A hotel is not a time to be anywhere for. */
export function spansOn(items: Item[], date: string, places: Map<string, Place>): Span[] {
  return itemsOnDay(items, date).flatMap((item) => {
    const { type, start, end } = item
    const begins = start.date === date
    if (type === 'stay' || !(begins ? start.time : end.date === date && end.time)) return []
    const from = begins ? toMinutes(start.time) : 0
    const over = end.date > date ? DAY_END : end.time ? toMinutes(end.time) : 0
    const at = places.get(item.placeId)
    const to = Math.min(DAY_END, over > from ? over : from + defaultMinutes(type))
    return [{ from, to, at, out: hasTwoPlaces(type) ? places.get(item.toPlaceId) : at, item, type }]
  })
}

const ROAD = 1.4
const KM_PER_HOUR = 50
const SAME_SPOT_KM = 0.05
/** A rough way between two spots, for when no route is known. */
export function roughMinutes(a?: LatLng, b?: LatLng): number {
  const km = a && b ? kmBetween(a, b) : 0
  return km < SAME_SPOT_KM ? 0 : Math.max(10, Math.round(((km * ROAD) / KM_PER_HOUR) * 60))
}

export const overlaps = (a: Pick<Span, 'from' | 'to'>, b: Pick<Span, 'from' | 'to'>) => a.from < b.to && b.from < a.to

/** True when there is also time to get there from what comes before, and on to what comes after. */
export const reachable = (span: Span, others: Span[]) =>
  others.every((o) => span.from >= o.to + roughMinutes(o.out, span.at) || o.from >= span.to + roughMinutes(span.out ?? span.at, o.at))
