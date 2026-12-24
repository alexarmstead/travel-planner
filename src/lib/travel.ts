import { milesText } from './distance'
import { addDays } from './dates'
import { toMinutes, toTime } from './times'
import { hasTwoPlaces, itemDays, itemsOnDay } from './items'
import type { HomeFields, Item, LatLng, Mode, Place, RouteFields, TravelChoice, When } from './types'
import { formatLength, lengthMinutes, shiftWhen } from './zones'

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
  /** When the plan before is over, and when the next begins, where the clock knows. */
  after?: When
  before?: When
}

export const HOME_ID = 'home'
/** Home, and the days the trip leaves it and comes back to it. */
export interface HomeEnds {
  place: Place
  first: string
  last: string
}
export const homePlace = ({ lat, lng, address }: HomeFields): Place => ({ id: HOME_ID, name: 'Home', lat, lng, address, category: 'other', url: '', notes: '' })
export const isHome = (place: Place) => place.id === HOME_ID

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
 * The first day starts at home and the last one ends there, when home is known: by road to the first stop,
 * or to the airport a flight leaves from.
 */
export function dayLegs(items: Item[], day: string, places: Map<string, Place>, home?: HomeEnds): Leg[] {
  const legs: Leg[] = []
  const lastNight = items.filter((i) => i.type === 'stay' && itemDays(i).includes(addDays(day, -1)))
  let last = lastNight.find((i) => i.status === 'locked') ?? lastNight[0]
  let at = places.get(last?.placeId ?? '')
  if (!at && home?.first === day) at = home.place
  /** When the plan before is over, if the clock knows. */
  let free: When | undefined
  const out = at
  const go = (to: Place | undefined, item: Item, by?: When, back?: boolean) => {
    if (!at || !to || kmBetween(at, to) < SAME_SPOT_KM) return
    const edge = back ? 'back' : at === out && !legs.length ? 'out' : undefined
    legs.push({ from: at, to, item, gap: free && by ? lengthMinutes(free, by) : null, ...(edge && { edge }), ...(free?.time && { after: free }), ...(by?.time && { before: by }) })
  }

  let tonight: Item | undefined
  for (const item of itemsOnDay(items, day)) {
    last = item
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
  // The way home is kept with the last plan of the trip, since no plan comes after it.
  else if (home?.last === day && last) go(home.place, last, undefined, true)
  return legs
}

/**
 * The way back to tonight's hotel: the last way of a day, when it leads to a stay. Of two possible hotels, the booked one.
 * There is none on a day that ends at the hotel already, or on the day of checking out for good.
 */
export function wayBack(legs: Leg[]): Leg | undefined {
  const last = legs.at(-1)
  if (!last || last.item.type !== 'stay') return undefined
  const choices = legs.filter((l) => l.item.type === 'stay' && l.from === last.from)
  return choices.find((l) => l.item.status === 'locked') ?? choices[0]
}

const FIVE = 5
const AIRPORT_EARLY = 120
/** When to leave home for the first way, or when the last one gets back, to five minutes. */
export function homeTime(leg: Leg, minutes: number | undefined): When | undefined {
  if (!minutes) return undefined
  const leaving = isHome(leg.from)
  // A drive carried onto the clock by hand sets off then, whatever the plans say.
  const placed = choiceFor(leg).time
  if (placed) {
    const off = { ...leg.item.start, date: leaving ? leg.item.start.date : (leg.after?.date ?? leg.item.end.date), time: placed }
    return leaving ? off : shiftWhen(off, minutes)
  }
  const known = leaving ? leg.before : leg.after
  if (!known) return undefined
  // A flight wants its passengers at the airport well before it leaves.
  const early = leaving && leg.item.type === 'flight' ? AIRPORT_EARLY : 0
  const exact = shiftWhen(known, leaving ? -minutes - early : minutes)
  const over = Number(exact.time.slice(3)) % FIVE
  return shiftWhen(exact, leaving ? -over : (FIVE - over) % FIVE)
}

/** The drive from home or back to it as a stretch of one day's clock: where it starts, and how long it shows. */
export interface HomeDrive {
  /** Minutes after midnight. */
  top: number
  height: number
  /** When to leave home, or when to expect to be back. */
  time: When
  leaving: boolean
  /** True when it was put there by hand. */
  placed?: boolean
}
export function homeDrive(leg: Leg, minutes: number | undefined, day: string, near?: number): HomeDrive | undefined {
  const leaving = !isHome(leg.to)
  const { item } = leg
  // Carried onto the clock by hand: it sets off then, and shows an hour long until its length is known.
  const placed = choiceFor(leg).time
  if (placed) {
    const off = { ...item.start, date: day, time: placed }
    const top = toMinutes(placed)
    return { top, height: Math.min(minutes || 60, 1440 - top), time: leaving ? off : shiftWhen(off, minutes ?? 0), leaving, placed: true }
  }
  // Only the drives from home and back find a time for themselves.
  if (!isHome(leg.from) && !isHome(leg.to)) return undefined
  // Nobody has to be on time for a check-in, but its time still says when the drive there ends; checking out, when the drive home starts.
  const hotel = item.type === 'stay' ? (leaving ? item.start : item.end) : undefined
  // Failing all else, `near`: the minute of the day's first timed plan, or the end of its last.
  const known =
    (leaving ? leg.before : leg.after) ??
    (hotel?.date === day && hotel.time ? hotel : undefined) ??
    (near === undefined ? undefined : { ...item.start, date: day, time: toTime(Math.min(1439, Math.max(0, near))) })
  if (!known || !minutes) return undefined
  const time = homeTime(leaving ? { ...leg, before: known } : { ...leg, after: known }, minutes)!
  const start = leaving ? time : known
  if (start.date !== day) return undefined
  const top = Number(start.time.slice(0, 2)) * 60 + Number(start.time.slice(3))
  // A drive that runs past midnight is shown as far as the day goes.
  return { top, height: Math.min(minutes, 1440 - top), time, leaving }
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

/** "~25 min drive · 8.7 mi", or without "~" when someone typed the minutes. */
export function travelText(mode: Mode, own: number | null | undefined, route: Pick<RouteFields, 'minutes' | 'km'> | undefined): string {
  if (own) return `${minutesText(own)} ${mode}`
  return route ? `~${minutesText(route.minutes)} ${mode} · ${milesText(route.km)}` : ''
}

/** Whole minutes from 1 up to a day, null for an emptied field, undefined for anything else. */
export function parseOwnMinutes(text: string): number | null | undefined {
  if (!text.trim()) return null
  const minutes = Number(text)
  return Number.isInteger(minutes) && minutes > 0 && minutes <= 1440 ? minutes : undefined
}
