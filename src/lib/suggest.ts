import { milesText } from './distance'
import { isOpen, knowsHours, opensOn, weekdayName, windowsOn, type Hours } from './hours'
import type { Gap } from './gaps'
import { defaultMinutes, itemDays, itemsOnDay, takesReservation, typeForCategory, typeNames } from './items'
import { byKind, kindNames, kindOf } from './kinds'
import { centerOf } from './near'
import { unscheduled } from './pins'
import { overlaps, reachable, spansOn, type Span } from './spans'
import { toMinutes, toTime } from './times'
import { kmBetween } from './travel'
import { lengthMinutes } from './zones'
import type { Category, Item, LatLng, Place } from './types'

/** Where people are on a day, and what is already planned. */
export interface DayInfo {
  date: string
  base: string
  at?: LatLng
  plans: { time: string; title: string; itemId: string }[]
}
export interface Pick {
  placeId: string
  date: string
  time: string
  reason: string
}

export function dayInfos(items: Item[], days: string[], places: Map<string, Place>, titleOf: (item: Item) => string): DayInfo[] {
  return days.map((date) => {
    const today = itemsOnDay(items, date)
    const stay = places.get(items.find((i) => i.type === 'stay' && itemDays(i).includes(date))?.placeId ?? '')
    const visited = today.flatMap((i) => places.get(i.placeId) ?? [])
    return {
      date,
      base: stay?.name ?? '',
      at: stay ?? centerOf(visited),
      plans: today.filter((i) => i.type !== 'stay').map((i) => ({ time: i.start.date === date ? i.start.time : '', title: titleOf(i), itemId: i.id })),
    }
  })
}

/** Saved places with no plan yet. Hotels and airports are not things to fit into a day. */
export const candidates = (places: Place[], items: Item[]) =>
  unscheduled(places, items).filter((p) => !['stay', 'transport'].includes(p.category)).sort(byKind)

/** Opening hours by place id, for the places Google knows. */
export type HoursMap = Map<string, Hours>
const lengthOf = (place: Place) => defaultMinutes(typeForCategory(place.category))
/** A time is fine unless the place is known to be shut then. */
const fits = (place: Place, hours: HoursMap, date: string, time: string) => {
  const known = hours.get(place.id)
  if (!knowsHours(known)) return true
  return time ? isOpen(known, date, time, lengthOf(place)) : windowsOn(known, date) !== 'closed'
}

const LIMIT = 40
const km = (place: Place, day: DayInfo) => (day.at ? Math.round(kmBetween(place, day.at) * 10) / 10 : undefined)

/** A change to a plan that is already on the calendar. */
export interface Move {
  itemId: string
  date: string
  time: string
  reason: string
}

const MOVABLE = 30
/** Plans the assistant may move: the kinds it arranges, on these days, unless locked in or already booked. */
export const movable = (items: Item[], days: string[]) =>
  items
    .filter((i) => ['activity', 'winery', 'food', 'cocktails'].includes(i.type) && i.status !== 'locked' && !i.reserved && days.includes(i.start.date))
    .slice(0, MOVABLE)

/** What a newer Worker also understands. The one before it passes over all of this. */
export interface RequestExtras {
  trip: { name: string; travelerNames: string[]; notes: string }
  /** The plans on the calendar, by id. */
  items: Map<string, Item>
  places: Map<string, Place>
  gaps: Gap[]
  checks: string[]
  /** Whether places that are not saved yet are welcome. */
  ideas?: boolean
}

/** Takes out what is nobody's business but the travelers': emails, prices and confirmation numbers. */
export const clean = (text: string) =>
  text
    .replace(/\S+@\S+\.\S+/g, '')
    .replace(/(?:US)?[$€£¥]\s?\d[\d.,]*|\b\d[\d.,]*\s?(?:USD|EUR|GBP|dollars|euros)\b/gi, '')
    .replace(/(?:\b(?:conf(?:irmation)?|booking|reservation|reference|ref|record locator|pnr)\b[\s.:#-]*)+(?:(?:number|no|code|id|is)\b[\s.:#-]*)*(?=[a-z0-9-]*\d)[a-z0-9-]{4,}/gi, '')
    .replace(/[ \t]{2,}/g, ' ')
    .trim()

/** What the assistant is told. Places go by short ids, so its answer can be checked. */
export function suggestRequest(days: DayInfo[], places: Place[], hours: HoursMap = new Map(), movers: Item[] = [], extras?: RequestExtras) {
  const weekdays = [...new Map(days.map((d) => [weekdayName(d.date), d.date])).entries()]
  const openOf = (id: string) => {
    const known = hours.get(id)
    return knowsHours(known) && { open: Object.fromEntries(weekdays.map(([name, date]) => [name, windowsOn(known, date)])) }
  }
  const about = (place: Place | undefined) => {
    const notes = extras && clean(place?.notes ?? '').slice(0, 200)
    return { ...(extras && place?.address && { address: place.address }), ...(notes && { notes }) }
  }
  const planDetails = (itemId: string, day: DayInfo) => {
    const item = extras?.items.get(itemId)
    if (!item) return {}
    const at = extras!.places.get(item.placeId)
    const far = at && km(at, day)
    return {
      minutes: lengthMinutes(item.start, item.end) || defaultMinutes(item.type),
      kind: typeNames[item.type],
      status: item.status,
      ...(takesReservation(item.type) && { reserved: Boolean(item.reserved) }),
      ...(far !== undefined && day.base && { near: `~${milesText(far)} from ${day.base}` }),
    }
  }
  return {
    days: days.map((day) => ({
      date: day.date, weekday: weekdayName(day.date), base: day.base,
      plans: day.plans.map(({ time, title, itemId }) => {
        const at = movers.findIndex((i) => i.id === itemId)
        return { time, title: extras ? clean(title) : title, ...(at >= 0 && { id: `m${at + 1}` }), ...planDetails(itemId, day) }
      }),
    })),
    planned: movers.map((item, i) => ({
      id: `m${i + 1}`,
      name: days.flatMap((d) => d.plans).find((p) => p.itemId === item.id)?.title ?? item.title,
      kind: typeNames[item.type],
      minutes: lengthMinutes(item.start, item.end) || defaultMinutes(item.type),
      date: item.start.date,
      time: item.start.time,
      ...openOf(item.placeId),
      ...about(extras?.places.get(item.placeId)),
    })),
    places: places.slice(0, LIMIT).map((place, i) => ({
      id: `p${i + 1}`,
      name: place.name,
      kind: kindNames[place.category],
      minutes: lengthOf(place),
      ...openOf(place.id),
      near: days
        .flatMap((day) => (day.at ? [{ date: day.date, km: km(place, day)! }] : []))
        .sort((a, b) => a.km - b.km)
        .slice(0, 4),
      ...about(place),
    })),
    ...(extras && {
      trip: { name: extras.trip.name, travelers: extras.trip.travelerNames, notes: clean(extras.trip.notes).slice(0, 400) },
      gaps: extras.gaps.slice(0, 30),
      checks: extras.checks.slice(0, 15),
      ...(extras.ideas && { ideas: true }),
    }),
  }
}

/** The plan as it stands, in the short ids the assistant knows. */
export const currentPicks = (picks: Pick[], places: Place[]) =>
  picks.flatMap(({ placeId, date, time, reason }) => {
    const at = places.findIndex((p) => p.id === placeId)
    return at < 0 || at >= LIMIT ? [] : [{ id: `p${at + 1}`, date, time, reason }]
  })

/** Keeps only answers that name a real place, a real day and a real time, once per place. */
export function readPicks(raw: unknown, days: DayInfo[], places: Place[], hours: HoursMap = new Map()): Pick[] {
  const picks: Pick[] = []
  for (const pick of Array.isArray(raw) ? raw : []) {
    const place = places[Number(String(pick?.id).slice(1)) - 1]
    if (!place || String(pick.id)[0] !== 'p' || !days.some((d) => d.date === pick.date) || picks.some((p) => p.placeId === place.id)) continue
    const time = /^([01]\d|2[0-3]):[0-5]\d$/.test(pick.time) ? pick.time : ''
    // The assistant is told the hours, and is still not trusted with them.
    if (!fits(place, hours, pick.date, time)) continue
    picks.push({ placeId: place.id, date: pick.date, time, reason: String(pick.reason ?? '').slice(0, 140) })
  }
  return sortPicks(picks)
}

/** Keeps only moves of a real plan to a real day and time when its place is open, and that change something. */
export function readMoves(raw: unknown, days: DayInfo[], movers: Item[], hours: HoursMap = new Map()): Move[] {
  const moves: Move[] = []
  for (const move of Array.isArray(raw) ? raw : []) {
    const item = movers[Number(String(move?.id).slice(1)) - 1]
    if (!item || String(move.id)[0] !== 'm' || !days.some((d) => d.date === move.date) || moves.some((m) => m.itemId === item.id)) continue
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(move.time) || (move.date === item.start.date && move.time === item.start.time)) continue
    const known = hours.get(item.placeId)
    const minutes = lengthMinutes(item.start, item.end) || defaultMinutes(item.type)
    if (knowsHours(known) && !isOpen(known, move.date, move.time, minutes)) continue
    moves.push({ itemId: item.id, date: move.date, time: move.time, reason: String(move.reason ?? '').slice(0, 140) })
  }
  return moves.sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time))
}

const sortPicks = (picks: Pick[]) => picks.sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time))

const spanAt = (time: string, minutes: number, at?: LatLng): Span => ({ from: toMinutes(time), to: toMinutes(time) + minutes, at, out: at })

/**
 * Leaves out whatever would run into a plan that stays put, or into another suggestion. The assistant is asked
 * to avoid this, and is not trusted with it. `placeOf` finds the place behind a pick, saved or not.
 */
export function withoutClashes(picks: Pick[], moves: Move[], items: Item[], days: string[], places: Map<string, Place>, placeOf: (id: string) => Place | undefined) {
  const itemOf = new Map(items.map((i) => [i.id, i]))
  let kept = moves
  let taken = new Map<string, Span[]>()
  const free = (date: string, span: Span) => {
    const there = taken.get(date) ?? []
    if (there.some((s) => overlaps(s, span))) return false
    taken.set(date, [...there, span])
    return true
  }
  // A move that is left out puts its plan back where it was, which may be in the way of another.
  for (;;) {
    const staying = items.filter((i) => !kept.some((m) => m.itemId === i.id))
    taken = new Map(days.map((d) => [d, spansOn(staying, d, places)]))
    const fine = kept.filter((m) => {
      const item = itemOf.get(m.itemId)!
      return free(m.date, spanAt(m.time, lengthMinutes(item.start, item.end) || defaultMinutes(item.type)))
    })
    if (fine.length === kept.length) break
    kept = fine
  }
  const fitting = picks.filter((p) => {
    const place = placeOf(p.placeId)
    return place && (!p.time || free(p.date, spanAt(p.time, lengthOf(place))))
  })
  return { picks: fitting, moves: kept, clashes: picks.length + moves.length - fitting.length - kept.length }
}

const every = (from: number, to: number) => Array.from({ length: (to - from) / 30 + 1 }, (_, i) => from + i * 30)
const DINNER = [1140, 1110, 1170, 1080, 1200, 1230]
const LUNCH = [750, 720, 780, 810]
/** Usual times for each kind of place, best first. */
const usual: Partial<Record<Category, number[]>> = {
  activity: [...every(600, 990), 540, 570],
  winery: every(660, 960),
  food: [...DINNER, ...LUNCH],
  cocktails: [1050, 1020, 1080, 1260, 1290],
}
const BIG_A_DAY = 3
const isBig = (type: string | undefined) => type === 'activity' || type === 'winery'
const mealOf = (from: number) => (from >= 990 ? 'dinner' : 'lunch')

/**
 * A plain arrangement for when the assistant cannot be reached. Each place goes to the nearest day with room for
 * it; a day holds at most three big things, one lunch and one dinner, and is walked through from near to near.
 * `taken` is what each day already holds.
 */
export function fallbackPicks(days: DayInfo[], places: Place[], hours: HoursMap = new Map(), taken?: ReadonlyMap<string, Span[]>): Pick[] {
  const held = (day: DayInfo) => taken?.get(day.date) ?? day.plans.filter((p) => p.time).map((p) => spanAt(p.time, 60))
  const chosen = new Map<string, Place[]>(days.map((d) => [d.date, []]))

  /** Times for all of these on one day, or nothing when they do not all fit. */
  const arrange = (day: DayInfo, wanted: Place[]): Map<Place, number> | undefined => {
    const spans = [...held(day)]
    const times = new Map<Place, number>()
    const big = wanted.filter((p) => isBig(typeForCategory(p.category)))
    if (big.length && big.length + spans.filter((s) => isBig(s.type)).length > BIG_A_DAY) return undefined
    const put = (place: Place, after = 0) => {
      const type = typeForCategory(place.category)
      const known = hours.get(place.id)
      const opens = knowsHours(known) ? opensOn(known, day.date).map(toMinutes) : []
      const fit = (from: number) => {
        const span = { from, to: from + lengthOf(place), at: place, out: place, type }
        const again = type === 'food' ? spans.some((s) => s.type === 'food' && mealOf(s.from) === mealOf(from)) : type === 'cocktails' && spans.some((s) => s.type === 'cocktails')
        return !again && fits(place, hours, day.date, toTime(from)) && reachable(span, spans) ? span : undefined
      }
      const options = [...(usual[kindOf(place.category)] ?? usual.activity!), ...opens]
      const span = [...options.filter((t) => t >= after), ...options.filter((t) => t < after)].reduce<Span | undefined>((got, t) => got ?? fit(t), undefined)
      if (!span) return undefined
      spans.push(span)
      times.set(place, span.from)
      return span
    }
    for (const kind of ['food', 'cocktails'] as const) for (const place of wanted) if (place.category === kind && !put(place)) return undefined
    let at: LatLng | undefined = day.at
    let after = 0
    for (const left = [...big]; left.length; ) {
      const next = at ? left.reduce((a, b) => (kmBetween(at!, b) < kmBetween(at!, a) ? b : a)) : left[0]
      const span = put(next, after)
      if (!span) return undefined
      after = span.to
      at = next
      left.splice(left.indexOf(next), 1)
    }
    return times
  }

  const order = [...places].sort((a, b) => Number(isBig(typeForCategory(b.category))) - Number(isBig(typeForCategory(a.category))))
  for (const place of order) {
    // Near the night's hotel, near the day's other stops, and not all on one day.
    const cost = (day: DayInfo) => {
      const stops = [...chosen.get(day.date)!, ...held(day).flatMap((s) => s.at ?? [])]
      return (km(place, day) ?? 1e4) + 3 * stops.length + (stops.length ? Math.min(...stops.map((s) => kmBetween(place, s))) / 2 : 0)
    }
    const day = [...days].sort((a, b) => cost(a) - cost(b)).find((d) => arrange(d, [...chosen.get(d.date)!, place]))
    if (day) chosen.get(day.date)!.push(place)
  }
  return sortPicks(days.flatMap((day) =>
    [...arrange(day, chosen.get(day.date)!)!].map(([place, from]) => {
      const far = km(place, day)
      return { placeId: place.id, date: day.date, time: toTime(from), reason: far === undefined ? '' : `~${milesText(far)} from ${day.base || 'that day’s plans'}` }
    }),
  ))
}
