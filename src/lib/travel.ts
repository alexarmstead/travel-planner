import { addDays } from './dates'
import { hasTwoPlaces, itemDays, itemsOnDay } from './items'
import type { Item, LatLng, Mode, Place, RouteFields, TravelChoice, When } from './types'
import { formatLength, lengthMinutes } from './zones'

/** The way from one stop to the next. */
export interface Leg {
  from: Place
  to: Place
  /** The plan it leads to, which keeps the choices made for it. */
  item: Item
  /** The first way of a day, out of last night's stay, or the last one, back to a stay listed earlier that day. */
  edge?: 'out' | 'back'
  /** Minutes between two timed plans, or null. */
  gap: number | null
}

const WALK_KM = 1.5
const SAME_SPOT_KM = 0.05
const RAD = Math.PI / 180

/** Straight-line distance. */
export function kmBetween(a: LatLng, b: LatLng): number {
  const h =
    Math.sin(((b.lat - a.lat) * RAD) / 2) ** 2 +
    Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(((b.lng - a.lng) * RAD) / 2) ** 2
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)))
}

export const pairKey = (from: Place, to: Place) => `${from.id}_${to.id}`
export const choiceFor = ({ item, from, to }: Leg): TravelChoice => item.travel?.[pairKey(from, to)] ?? {}
export const modeOf = (leg: Leg): Mode => choiceFor(leg).mode ?? (kmBetween(leg.from, leg.to) < WALK_KM ? 'walk' : 'drive')

/**
 * Every way to travel on a day, in order. The day starts at last night's stay and ends at tonight's.
 * Nothing leads into a flight that is landing, or out of one still in the air.
 */
export function dayLegs(items: Item[], day: string, places: Map<string, Place>): Leg[] {
  const legs: Leg[] = []
  const lastNight = items.filter((i) => i.type === 'stay' && itemDays(i).includes(addDays(day, -1)))
  let at = places.get((lastNight.find((i) => i.status === 'locked') ?? lastNight[0])?.placeId ?? '')
  /** When the plan before is over, if the clock knows. */
  let free: When | undefined
  const out = at
  const go = (to: Place | undefined, item: Item, by?: When, back?: boolean) => {
    if (!at || !to || kmBetween(at, to) < SAME_SPOT_KM) return
    const edge = back ? 'back' : at === out && !legs.length ? 'out' : undefined
    legs.push({ from: at, to, item, gap: free && by ? lengthMinutes(free, by) : null, ...(edge && { edge }) })
  }

  let tonight: Item | undefined
  for (const item of itemsOnDay(items, day)) {
    const place = places.get(item.placeId)
    const begins = item.start.date === day
    const start = begins && item.start.time ? item.start : undefined
    if (item.type === 'stay') {
      // Arriving after check-in opens is fine, so a stay is never a time to be on time for.
      go(place, item)
      if (!start) continue
      tonight = item
      at = place ?? at
      free = start
      continue
    }
    const ends = item.end.date <= day
    const moves = hasTwoPlaces(item.type)
    if (!moves || begins) go(place, item, start)
    const next = moves ? (ends ? places.get(item.toPlaceId) : undefined) : (place ?? at)
    const known = (ends && item.end.time && item.end) || start
    if (known || moves || place) free = known || undefined
    at = next
  }
  if (tonight) go(places.get(tonight.placeId), tonight, undefined, true)
  return legs
}

/** A transfer's own way, when both ends are known. */
export function transferRoutes(items: Item[], places: Map<string, Place>): { from: Place; to: Place; mode: Mode }[] {
  return items.flatMap((item) => {
    const [from, to] = [places.get(item.placeId), places.get(item.toPlaceId)]
    return item.type === 'transfer' && from && to && kmBetween(from, to) >= SAME_SPOT_KM ? [{ from, to, mode: 'drive' as const }] : []
  })
}

const at = ({ lat, lng }: LatLng) => `${lat.toFixed(5)}_${lng.toFixed(5)}`
/** The saved route's id. A moved place or another mode gives another id, and so a new calculation. */
export const routeId = (from: LatLng, to: LatLng, mode: Mode) => `${mode}_${at(from)}_${at(to)}`

export const isTight = ({ gap }: Leg, minutes: number | undefined) => gap !== null && minutes !== undefined && gap < minutes

const minutesText = (minutes: number) => (minutes < 60 ? `${minutes} min` : formatLength(minutes))
const kmText = (km: number) => `${km < 10 ? km.toFixed(1) : Math.round(km)} km`

/** "~25 min drive · 14 km", or without "~" when someone typed the minutes. */
export function travelText(mode: Mode, own: number | null | undefined, route: Pick<RouteFields, 'minutes' | 'km'> | undefined): string {
  if (own) return `${minutesText(own)} ${mode}`
  return route ? `~${minutesText(route.minutes)} ${mode} · ${kmText(route.km)}` : ''
}

/** Whole minutes from 1 up to a day, null for an emptied field, undefined for anything else. */
export function parseOwnMinutes(text: string): number | null | undefined {
  if (!text.trim()) return null
  const minutes = Number(text)
  return Number.isInteger(minutes) && minutes > 0 && minutes <= 1440 ? minutes : undefined
}
