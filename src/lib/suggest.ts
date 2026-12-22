import { isOpen, knowsHours, opensOn, weekdayName, windowsOn, type Hours } from './hours'
import { defaultMinutes, itemDays, itemsOnDay, typeForCategory } from './items'
import { byKind, kindNames, kindOf } from './kinds'
import { centerOf } from './near'
import { unscheduled } from './pins'
import { kmBetween } from './travel'
import type { Category, Item, LatLng, Place } from './types'

/** Where people are on a day, and what is already planned. */
export interface DayInfo {
  date: string
  base: string
  at?: LatLng
  plans: { time: string; title: string }[]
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
      plans: today.filter((i) => i.type !== 'stay').map((i) => ({ time: i.start.date === date ? i.start.time : '', title: titleOf(i) })),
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

/** What the assistant is told. Places go by short ids, so its answer can be checked. */
export function suggestRequest(days: DayInfo[], places: Place[], hours: HoursMap = new Map()) {
  const weekdays = [...new Map(days.map((d) => [weekdayName(d.date), d.date])).entries()]
  return {
    days: days.map(({ date, base, plans }) => ({ date, weekday: weekdayName(date), base, plans })),
    places: places.slice(0, LIMIT).map((place, i) => ({
      id: `p${i + 1}`,
      name: place.name,
      kind: kindNames[place.category],
      minutes: lengthOf(place),
      ...(knowsHours(hours.get(place.id)) && { open: Object.fromEntries(weekdays.map(([name, date]) => [name, windowsOn(hours.get(place.id)!, date)])) }),
      near: days
        .flatMap((day) => (day.at ? [{ date: day.date, km: km(place, day)! }] : []))
        .sort((a, b) => a.km - b.km)
        .slice(0, 4),
    })),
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
    if (!place || !days.some((d) => d.date === pick.date) || picks.some((p) => p.placeId === place.id)) continue
    const time = /^([01]\d|2[0-3]):[0-5]\d$/.test(pick.time) ? pick.time : ''
    // The assistant is told the hours, and is still not trusted with them.
    if (!fits(place, hours, pick.date, time)) continue
    picks.push({ placeId: place.id, date: pick.date, time, reason: String(pick.reason ?? '').slice(0, 140) })
  }
  return sortPicks(picks)
}

const sortPicks = (picks: Pick[]) => picks.sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time))

const slots: Partial<Record<Category, string[]>> = {
  activity: ['10:00', '14:00'],
  winery: ['13:00', '15:30', '11:00'],
  food: ['19:00', '12:30'],
  cocktails: ['17:30', '21:00'],
}

/** A plain arrangement for when the assistant cannot be reached: the nearest day with room for that kind of place. */
export function fallbackPicks(days: DayInfo[], places: Place[], hours: HoursMap = new Map()): Pick[] {
  const picks: Pick[] = []
  const taken = (date: string, time: string) =>
    picks.some((p) => p.date === date && p.time === time) || days.find((d) => d.date === date)!.plans.some((p) => p.time === time)
  const load = (date: string) => picks.filter((p) => p.date === date).length
  for (const place of places) {
    const usual = slots[kindOf(place.category)] ?? slots.activity!
    const known = hours.get(place.id)
    const order = [...days].sort((a, b) => (km(place, a) ?? 1e6) - (km(place, b) ?? 1e6) || load(a.date) - load(b.date))
    for (const day of order) {
      // The usual times first; failing those, when the place opens that day.
      const times = knowsHours(known) ? [...usual, ...opensOn(known, day.date)] : usual
      const time = times.find((t) => !taken(day.date, t) && fits(place, hours, day.date, t))
      if (!time) continue
      const far = km(place, day)
      picks.push({ placeId: place.id, date: day.date, time, reason: far === undefined ? '' : `~${far} km from ${day.base || 'that day’s plans'}` })
      break
    }
  }
  return sortPicks(picks)
}
