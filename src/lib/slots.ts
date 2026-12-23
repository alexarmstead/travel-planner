import { milesText } from './distance'
import { daysBetween } from './dates'
import { isOpen, knowsHours, opensOn, type Hours } from './hours'
import { defaultMinutes, hasTwoPlaces, itemDays, itemTitle, typeForCategory } from './items'
import { kindOf } from './kinds'
import { dayInfos } from './suggest'
import { toMinutes, toTime } from './times'
import { kmBetween } from './travel'
import type { Category, Item, LatLng, Place } from './types'

/** A time to go, with a short true reason for it. */
export interface Slot {
  date: string
  time: string
  reason: string
}

export interface SlotContext {
  items: Item[]
  days: string[]
  placeMap: Map<string, Place>
  /** Opening hours, only when they happen to be known. */
  hours?: Hours
  today: string
  /** The clock now, "14:05". Times before it are over when the day is today. */
  now?: string
  /** Only this day. */
  date?: string
  /** Only this time, on whichever days it suits. */
  time?: string
  /** Someone's own appointments on a day. */
  busyOn?: (date: string) => { time: string; endTime: string }[]
}

const DAY = 1440
const COUNT = 4
/** Two suggestions on one day are at least this far apart. */
const APART = 120

/** The usual times for each kind of place, best first, then others worth offering on a chosen day. */
const usual: Partial<Record<Category, [string[], string[]]>> = {
  activity: [['10:00', '14:00', '16:00'], ['09:00', '11:00', '12:00', '13:00', '15:00', '17:00']],
  winery: [['11:00', '14:00', '15:30', '13:00'], ['10:30', '12:00', '16:00']],
  food: [['19:00', '12:30', '20:00', '18:00'], ['12:00', '13:00', '18:30', '19:30']],
  cocktails: [['17:30', '21:00', '16:30'], ['17:00', '18:00', '20:30', '21:30']],
}
const mornings: [string[], string[]] = [['09:00', '10:30', '08:00', '15:00'], ['08:30', '09:30', '10:00', '11:00']]
const timesFor = ({ category, name }: Place) =>
  category === 'food' && /\b(?:bakery|coffee|caf[eé]|roasters|bagels?|donuts?|doughnuts?|patisserie|boulangerie|creamery)(?!\p{L})/iu.test(name)
    ? mornings
    : (usual[kindOf(category)] ?? usual.activity!)

const meal = (minutes: number) => (minutes < 660 ? 'breakfast' : minutes < 960 ? 'lunch' : 'dinner')
/** Rough minutes on the road: roads are longer than the straight line, and nothing takes no time at all. */
export const roughMinutes = (a: LatLng | undefined, b: LatLng) => (a ? Math.max(10, Math.round(((kmBetween(a, b) * 1.4) / 50) * 60)) : 10)
const kmText = (km: number) => (km < 0.1 ? 'Beside' : `~${milesText(km)} from`)

/** A stretch of a day that is taken, and where people are before and after it. */
interface Span {
  from: number
  to: number
  start?: LatLng
  end?: LatLng
}

function spansOn(date: string, { items, placeMap, busyOn }: SlotContext): Span[] {
  const plans = items.flatMap((item): Span[] => {
    const { type, start, end } = item
    if (type === 'stay' || type === 'note' || date < start.date || date > end.date || !start.time) return []
    const place = placeMap.get(item.placeId)
    const from = start.date === date ? toMinutes(start.time) : 0
    const length = end.time ? toMinutes(end.time) + daysBetween(date, end.date) * DAY : from + defaultMinutes(type)
    return [{ from, to: Math.max(from + 15, Math.min(DAY, length)), start: place, end: hasTwoPlaces(type) ? (placeMap.get(item.toPlaceId) ?? place) : place }]
  })
  const own = (busyOn?.(date) ?? []).filter((b) => b.time).map((b) => ({ from: toMinutes(b.time), to: b.endTime ? toMinutes(b.endTime) : toMinutes(b.time) + 60 }))
  return [...plans, ...own]
}

/** Everything that rules a time out: it is over, the place is shut, a plan is in the way, or that meal is taken. */
function fits(place: Place, date: string, time: string, spans: Span[], context: SlotContext): boolean {
  const { today, now = '00:00', hours, items } = context
  if (date < today || (date === today && time <= now)) return false
  const type = typeForCategory(place.category)
  const minutes = defaultMinutes(type)
  if (knowsHours(hours) && !isOpen(hours, date, time, minutes)) return false
  const from = toMinutes(time)
  const to = from + minutes
  if (spans.some((s) => from < s.to + (s.end || !s.start ? roughMinutes(s.end, place) : 10) && to + roughMinutes(s.start, place) > s.from)) return false
  return type !== 'food' || !items.some((i) => i.type === 'food' && i.start.date === date && i.start.time && meal(toMinutes(i.start.time)) === meal(from))
}

const parts: [string, number, number][] = [['Free morning', 0, 720], ['Free afternoon', 720, 1020], ['Free evening', 1020, DAY]]

/** The best few times to go, best first and spread over the days where it can be. */
export function suggestSlots(place: Place, context: SlotContext): Slot[] {
  const { items, days, placeMap, hours, date: only, time: fixed } = context
  const wanted = only ? [only] : days
  const infos = dayInfos(items, wanted, placeMap, (item) => itemTitle(item, placeMap))
  const scored = infos.flatMap((day) => {
    const { date } = day
    const spans = spansOn(date, context)
    // Whatever is nearest that day: a plan, or where the night is spent.
    const visits = items
      .filter((i) => i.type !== 'stay' && !hasTwoPlaces(i.type) && itemDays(i).includes(date))
      .flatMap((i) => placeMap.get(i.placeId) ?? [])
      .map((p) => ({ name: p.name, km: kmBetween(place, p), plan: true }))
    const base = day.base && day.at ? [{ name: day.base, km: kmBetween(place, day.at), plan: false }] : []
    const nearest = [...visits, ...base].filter((v) => v.name !== place.name).sort((a, b) => a.km - b.km)[0]
    const [best, more] = timesFor(place)
    const opening = knowsHours(hours) ? opensOn(hours, date) : []
    return [...new Set(fixed ? [fixed] : [...best, ...(only ? more : []), ...opening])]
      .map((time, rank) => ({ time, rank }))
      .filter(({ time }) => fits(place, date, time, spans, context))
      .map(({ time, rank }) => {
        const [free, from, to] = parts.find(([, start, end]) => toMinutes(time) >= start && toMinutes(time) < end)!
        const isFree = !spans.some((s) => s.from < to && s.to > from)
        const far = nearest && `${kmText(nearest.km)} ${nearest.name}`
        const reason = (nearest && (nearest.km <= 3 || nearest.plan) ? far : isFree ? free : far) ?? ''
        const score = Math.min(nearest?.km ?? 15, 80) + rank * 4 + day.plans.length * 1.5
        return { date, time, reason, score }
      })
  }).sort((a, b) => a.score - b.score || a.date.localeCompare(b.date) || a.time.localeCompare(b.time))

  const picked: typeof scored = []
  const clear = (s: (typeof scored)[number], gap: number) =>
    !picked.some((p) => p.date === s.date && Math.abs(toMinutes(p.time) - toMinutes(s.time)) < gap)
  for (const slot of scored) if (picked.length < COUNT && clear(slot, DAY)) picked.push(slot)
  for (const slot of scored) if (picked.length < COUNT - 1 && clear(slot, only ? 60 : APART)) picked.push(slot)
  return picked.map(({ date, time, reason }) => ({ date, time, reason }))
}

const CHIPS = 8
/** Times to offer on a chosen day, in order of the clock. */
export function nearestTimes(place: Place, date: string, context: SlotContext): string[] {
  const { today, now = '00:00', hours } = context
  const [best, more] = timesFor(place)
  const all = [...new Set([...best, ...more, ...(knowsHours(hours) ? opensOn(hours, date) : [])])]
  const spans = spansOn(date, context)
  const free = all.filter((time) => fits(place, date, time, spans, context))
  // A full day still offers its usual times: two plans may overlap if someone wants them to.
  const rest = free.length ? free : all.filter((time) => date !== today || time > now)
  return rest.slice(0, CHIPS).sort()
}

/** The nights still without a hotel: from the first one, or from a chosen day, until the next hotel or the end of the trip. */
export function openNights({ items, days, today, date }: SlotContext): { date: string; nights: number } {
  const taken = new Set(items.filter((i) => i.type === 'stay').flatMap(itemDays))
  const nights = days.length > 1 ? days.slice(0, -1) : days
  const start = date ?? nights.find((d) => d >= today && !taken.has(d)) ?? nights.find((d) => d >= today) ?? nights[0]
  const from = nights.indexOf(start)
  if (from < 0) return { date: start, nights: 1 }
  const next = nights.findIndex((d, i) => i > from && taken.has(d))
  return { date: start, nights: Math.max(1, (next < 0 ? nights.length : next) - from) }
}
/** The time on this device, "14:05". */
export const clockNow = (at: Date) => toTime(at.getHours() * 60 + at.getMinutes())
