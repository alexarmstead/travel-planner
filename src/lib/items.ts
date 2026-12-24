import { addDays, daysBetween, tripDays } from './dates'
import { shiftWhen, toMinutes } from './times'
import type { Category, Item, ItemFields, ItemType, Place, StatusFilter, When } from './types'
import { lengthMinutes } from './zones'

export const typeNames: Record<ItemType, string> = {
  flight: 'Flight',
  stay: 'Hotel',
  transfer: 'Transfer',
  activity: 'Activity',
  winery: 'Winery',
  food: 'Restaurant',
  cocktails: 'Cocktails',
  note: 'Note',
}

const typeCategory: Record<ItemType, Category> = {
  flight: 'transport',
  stay: 'stay',
  transfer: 'transport',
  activity: 'activity',
  winery: 'winery',
  food: 'food',
  cocktails: 'cocktails',
  note: 'other',
}
export const itemCategory = (type: ItemType) => typeCategory[type]

export const typeForCategory = (category: Category): ItemType =>
  category === 'transport' ? 'transfer' : category === 'other' || category === 'sight' ? 'activity' : category

const VISITS: ItemType[] = ['activity', 'winery', 'food', 'cocktails']
/**
 * The plans to retype when a place turns out to be another kind: those at the place that had taken their type from it.
 * A plan someone gave a type of its own keeps it, and so do hotels, flights, transfers and notes.
 */
export function retyped(items: Item[], placeId: string, was: Category, now: Category): { id: string; type: ItemType }[] {
  const [from, to] = [typeForCategory(was), typeForCategory(now)]
  if (from === to || !VISITS.includes(from) || !VISITS.includes(to)) return []
  return items.filter((i) => i.placeId === placeId && i.type === from).map(({ id }) => ({ id, type: to }))
}

/** How long a plan is assumed to take once it has a start time. */
export const defaultMinutes = (type: ItemType) => (type === 'winery' ? 120 : type === 'food' ? 90 : 60)

/** The kinds of plan that usually need a booking. */
export const takesReservation = (type: ItemType) => type === 'winery' || type === 'food'
export const reservationText = (item: Pick<Item, 'type' | 'reserved'>) =>
  takesReservation(item.type) ? (item.reserved ? 'Reservation made' : 'No reservation yet') : ''

/** Flights and transfers go from one place to another. */
export const hasTwoPlaces = (type: ItemType) => type === 'flight' || type === 'transfer'

export function itemTitle(item: ItemFields, places: Map<string, Place>): string {
  if (item.title) return item.title
  const from = places.get(item.placeId)?.name
  const to = hasTwoPlaces(item.type) ? places.get(item.toPlaceId)?.name : undefined
  return item.flightNumber || (from && to ? `${from} to ${to}` : from || to) || typeNames[item.type]
}

/** The days an item shows on. A stay covers its nights, so not the check-out day. */
export function itemDays({ type, start, end }: Pick<Item, 'type' | 'start' | 'end'>): string[] {
  const last = type === 'stay' ? addDays(end.date, -1) : end.date
  return tripDays(start.date, last > start.date ? last : start.date)
}

/** Every trip day, plus any day outside the trip that still has a plan on it. */
export function planDays(start: string, end: string, items: Item[]): string[] {
  const days = new Set([...tripDays(start, end), ...items.map((i) => i.start.date)])
  return [...days].sort()
}

export const matchesStatus = (item: Item, filter: StatusFilter) => filter === 'all' || item.status === filter

/**
 * A day in order. Timed items follow the clock; items with no time hold the position
 * given by sortOrder; the night's stay comes last unless it has a check-in time that day.
 */
export function itemsOnDay(items: Item[], day: string): Item[] {
  const today = items
    .filter((i) => itemDays(i).includes(day))
    .sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id))
  const isNight = (i: Item) => i.type === 'stay' && !(i.start.date === day && i.start.time)
  const plans = today.filter((i) => !isNight(i))
  const clock = (i: Item) => (i.start.date === day ? i.start.time : i.end.time)
  const timed = plans.filter(clock).sort((a, b) => toMinutes(clock(a)) - toMinutes(clock(b)))
  return [...plans.map((i) => (clock(i) ? timed.shift()! : i)), ...today.filter(isNight)]
}

/** Swaps an item with its neighbor and returns the sortOrder values that must change. */
export function reorder(dayItems: Item[], id: string, step: 1 | -1): { id: string; sortOrder: number }[] {
  const from = dayItems.findIndex((i) => i.id === id)
  const to = from + step
  if (from < 0 || to < 0 || to >= dayItems.length) return []
  const next = [...dayItems]
  ;[next[from], next[to]] = [next[to], next[from]]
  const orders = dayItems.map((i) => i.sortOrder).sort((a, b) => a - b)
  for (let i = 1; i < orders.length; i++) orders[i] = Math.max(orders[i], orders[i - 1] + 1)
  return next.map(({ id }, i) => ({ id, sortOrder: orders[i] })).filter((c, i) => c.sortOrder !== next[i].sortOrder)
}

type Span = Pick<Item, 'start' | 'end'>

export const moveItem = ({ start, end }: Span, days: number, minutes: number): Span => ({
  start: shiftWhen(start, days, minutes),
  end: shiftWhen(end, days, start.time ? minutes : 0),
})

/** A new start keeps the length, as calendars do. A first start time brings the usual length for that kind of plan. */
export function changeStart({ start, end, type }: Span & { type?: ItemType }, next: When): Span {
  if (!start.time && next.time && !end.time && type && type !== 'stay' && !hasTwoPlaces(type)) {
    return { start: next, end: { ...shiftWhen(next, 0, defaultMinutes(type)), tz: end.tz } }
  }
  const minutes = start.time && next.time ? toMinutes(next.time) - toMinutes(start.time) : 0
  return { start: next, end: shiftWhen(end, daysBetween(start.date, next.date), minutes) }
}

/** An arrival that reads earlier than the departure means the next day, and stops meaning it once fixed. */
export function changeEndTime({ start, end }: Span, time: string): When {
  const next = { ...end, time }
  const gap = daysBetween(start.date, end.date)
  if (!time || !start.time || gap < 0 || gap > 1) return next
  if (gap === 1 && end.time && lengthMinutes(start, end)! >= 1440) return next
  const sameDay = { ...next, date: start.date }
  return lengthMinutes(start, sameDay)! > 0 ? sameDay : { ...next, date: addDays(start.date, 1) }
}

/** The zone people are in on a day: where the latest earlier plan ended. */
export function zoneOnDay(items: Item[], day: string, fallback: string): string {
  const byStart = [...items].sort((a, b) => a.start.date.localeCompare(b.start.date) || a.sortOrder - b.sortOrder)
  const before = byStart.filter((i) => i.start.date <= day)
  return before.at(-1)?.end.tz ?? byStart[0]?.start.tz ?? fallback
}
