import { hasTwoPlaces, itemsOnDay } from './items'
import type { Item, LatLng, Place } from './types'

export interface Pin {
  place: Place
  number: number
}

const stops = (item: Item) => (hasTwoPlaces(item.type) ? [item.placeId, item.toPlaceId] : [item.placeId])
/** On the day an overnight flight lands, only its arrival counts. */
const stopsOn = (item: Item, day: string) =>
  hasTwoPlaces(item.type) && day > item.start.date ? [item.toPlaceId] : stops(item)

/** Numbers each place at its first stop, in day order. */
export function numberedPins(items: Item[], days: string[], places: Map<string, Place>): Pin[] {
  const ids = new Set(days.flatMap((day) => itemsOnDay(items, day).flatMap((item) => stopsOn(item, day))))
  return [...ids].flatMap((id) => places.get(id) ?? []).map((place, i) => ({ place, number: i + 1 }))
}

/** Saved places with no plan: the "want to go" list. */
export function unscheduled(places: Place[], items: Item[]): Place[] {
  const used = new Set(items.flatMap(stops))
  return places.filter((p) => !used.has(p.id))
}

/** The pin numbers for one item, such as "2" or "2–3". */
export function itemNumbers(item: Item, pins: Pin[]): string {
  const numbers = stops(item).flatMap((id) => pins.find((p) => p.place.id === id)?.number ?? [])
  return [...new Set(numbers)].join('–')
}

export function flightLines(items: Item[], places: Map<string, Place>): [number, number][][] {
  return items.flatMap((item) => {
    const from = places.get(item.placeId)
    const to = places.get(item.toPlaceId)
    return item.type === 'flight' && from && to && from !== to ? [greatCircle(from, to)] : []
  })
}

const rad = Math.PI / 180

/** The shortest path over the globe as [lng, lat] points. Longitudes run on past 180 so a line never jumps. */
export function greatCircle(a: LatLng, b: LatLng, steps = 64): [number, number][] {
  const vector = ({ lat, lng }: LatLng) => [
    Math.cos(lat * rad) * Math.cos(lng * rad),
    Math.cos(lat * rad) * Math.sin(lng * rad),
    Math.sin(lat * rad),
  ]
  const [p, q] = [vector(a), vector(b)]
  const angle = Math.acos(Math.min(1, Math.max(-1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2])))
  if (angle < 1e-6) return [[a.lng, a.lat], [b.lng, b.lat]]
  let previous = a.lng
  return Array.from({ length: steps + 1 }, (_, i) => {
    const [s, t] = [Math.sin((1 - i / steps) * angle), Math.sin((i / steps) * angle)]
    const [x, y, z] = p.map((v, k) => (v * s + q[k] * t) / Math.sin(angle))
    let lng = Math.atan2(y, x) / rad
    lng += 360 * Math.round((previous - lng) / 360)
    previous = lng
    return [lng, Math.atan2(z, Math.hypot(x, y)) / rad]
  })
}
