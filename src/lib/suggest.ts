import { itemDays, itemsOnDay } from './items'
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

const LIMIT = 40
const km = (place: Place, day: DayInfo) => (day.at ? Math.round(kmBetween(place, day.at) * 10) / 10 : undefined)

/** What the assistant is told. Places go by short ids, so its answer can be checked. */
export function suggestRequest(days: DayInfo[], places: Place[]) {
  return {
    days: days.map(({ date, base, plans }) => ({ date, base, plans })),
    places: places.slice(0, LIMIT).map((place, i) => ({
      id: `p${i + 1}`,
      name: place.name,
      kind: kindNames[place.category],
      near: days
        .flatMap((day) => (day.at ? [{ date: day.date, km: km(place, day)! }] : []))
        .sort((a, b) => a.km - b.km)
        .slice(0, 4),
    })),
  }
}

/** Keeps only answers that name a real place, a real day and a real time, once per place. */
export function readPicks(raw: unknown, days: DayInfo[], places: Place[]): Pick[] {
  const picks: Pick[] = []
  for (const pick of Array.isArray(raw) ? raw : []) {
    const place = places[Number(String(pick?.id).slice(1)) - 1]
    if (!place || !days.some((d) => d.date === pick.date) || picks.some((p) => p.placeId === place.id)) continue
    const time = /^([01]\d|2[0-3]):[0-5]\d$/.test(pick.time) ? pick.time : ''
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
export function fallbackPicks(days: DayInfo[], places: Place[]): Pick[] {
  const picks: Pick[] = []
  const taken = (date: string, time: string) =>
    picks.some((p) => p.date === date && p.time === time) || days.find((d) => d.date === date)!.plans.some((p) => p.time === time)
  const load = (date: string) => picks.filter((p) => p.date === date).length
  for (const place of places) {
    const times = slots[kindOf(place.category)] ?? slots.activity!
    const order = [...days].sort((a, b) => (km(place, a) ?? 1e6) - (km(place, b) ?? 1e6) || load(a.date) - load(b.date))
    for (const day of order) {
      const time = times.find((t) => !taken(day.date, t))
      if (!time) continue
      const far = km(place, day)
      picks.push({ placeId: place.id, date: day.date, time, reason: far === undefined ? '' : `~${far} km from ${day.base || 'that day’s plans'}` })
      break
    }
  }
  return sortPicks(picks)
}
