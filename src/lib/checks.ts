import { isOverdue, listPayments } from './costs'
import { addDays, daysBetween, formatDay, tripDays } from './dates'
import { isOpen, knowsHours, weekdayName, windowsOn, type Hours } from './hours'
import { itemDays, itemTitle, takesReservation } from './items'
import { overlaps, spansOn } from './spans'
import { candidates } from './suggest'
import { formatTime, toMinutes, toTime } from './times'
import type { Cost, Item, Place } from './types'
import { formatLength } from './zones'

export type CheckKind = 'payment' | 'shut' | 'overlap' | 'tight' | 'flight' | 'hotel' | 'reservation' | 'empty' | 'unplaced'
/** Something on the trip worth a look, and where a tap on it leads. */
export interface Check {
  id: string
  kind: CheckKind
  date?: string
  time?: string
  text: string
  itemId?: string
  placeId?: string
  action: 'item' | 'day' | 'cost' | 'places'
  /** The cost, for a payment that belongs to no plan. */
  costId?: string
}
/** A way that takes longer than the time left for it. */
export interface TightWay {
  itemId: string
  date: string
  from: string
  to: string
  minutes: number
  gap: number
}
interface Trip {
  startDate: string
  endDate: string
}
interface Options {
  trip: Trip
  items: Item[]
  days: string[]
  placeMap: Map<string, Place>
  costs: Cost[]
  hours?: Map<string, Hours>
  tight?: TightWay[]
  today: string
}

const SOON_DAYS = 14
const rank: Record<CheckKind, number> = { payment: 2, shut: 1, overlap: 1, tight: 1, flight: 3, hotel: 3, reservation: 4, empty: 5, unplaced: 6 }

/** Days in a row, each run once. */
function runs(dates: string[]): string[][] {
  const found: string[][] = []
  for (const date of dates) {
    const last = found.at(-1)
    if (last && addDays(last.at(-1)!, 1) === date) last.push(date)
    else found.push([date])
  }
  return found
}

const minutesText = (minutes: number) => (minutes < 60 ? `${minutes} min` : formatLength(minutes))

/** What deserves attention, worked out on the device. The most urgent come first, then the earliest; days gone by are left out. */
export function tripChecks({ trip, items, days, placeMap, costs, hours, tight = [], today }: Options): Check[] {
  const found: (Check & { rank: number })[] = []
  const add = (check: Omit<Check, 'action'> & { action?: Check['action'] }, order = rank[check.kind]) =>
    found.push({ action: check.itemId ? 'item' : 'day', ...check, rank: order })
  const title = (item: Item) => itemTitle(item, placeMap)
  const ahead = days.filter((d) => d >= today)

  for (const cost of listPayments(costs)) {
    const { dueDate, paidDate } = cost
    if (paidDate || !dueDate || daysBetween(today, dueDate) > SOON_DAYS) continue
    const item = items.find((i) => i.id === cost.cost.itemId)
    const what = [cost.label || 'Payment', item ? title(item) : cost.cost.label].filter(Boolean).join(' for ')
    const late = isOverdue(cost, today)
    add({
      id: `payment-${cost.cost.id}-${cost.id}`, kind: 'payment', date: dueDate, text: `${what} ${late ? 'is overdue' : dueDate === today ? 'is due today' : 'is due soon'}`,
      ...(item ? { itemId: item.id } : { action: 'cost' as const, costId: cost.cost.id }),
    }, late ? 0 : undefined)
  }

  for (const date of ahead) {
    const spans = spansOn(items, date, placeMap)
    spans.forEach((span, i) => {
      const item = span.item!
      const starts = item.start.date === date
      const base = { date, time: item.start.time, itemId: item.id }
      for (const other of spans.slice(i + 1)) {
        if (overlaps(span, other)) add({ ...base, id: `overlap-${item.id}-${other.item!.id}`, kind: 'overlap', time: other.item!.start.time, itemId: other.item!.id, text: `${title(item)} and ${title(other.item!)} overlap` })
      }
      if (!starts) return
      const known = hours?.get(item.placeId)
      if (knowsHours(known) && !isOpen(known, date, item.start.time, span.to - span.from)) {
        const why = known.closedForGood ? 'has closed for good'
          : windowsOn(known, date) === 'closed' ? `is closed on ${weekdayName(date)}s`
          : `is not open from ${formatTime(item.start.time)} to ${formatTime(toTime(span.to % 1440))}`
        add({ ...base, id: `shut-${item.id}`, kind: 'shut', placeId: item.placeId, text: `${title(item)} ${why}` })
      }
      if (takesReservation(item.type) && !item.reserved) {
        add({ ...base, id: `reservation-${item.id}`, kind: 'reservation', text: `No reservation yet at ${title(item)}` }, daysBetween(today, date) <= SOON_DAYS ? 2 : undefined)
      }
    })
  }

  for (const { itemId, date, from, to, minutes, gap } of tight) {
    // Plans that overlap are already named above.
    if (date < today || gap < 0) continue
    add({ id: `tight-${itemId}`, kind: 'tight', date, itemId, time: items.find((i) => i.id === itemId)?.start.time, text: `Only ${minutesText(gap)} from ${from} to ${to} (takes ~${minutesText(minutes)})` })
  }

  for (const item of items) {
    if (item.type !== 'flight' || item.start.date < today) continue
    const missing = [!(item.start.time && item.end.time) && 'times', !item.flightNumber && 'flight number'].filter(Boolean)
    if (missing.length) add({ id: `flight-${item.id}`, kind: 'flight', date: item.start.date, time: item.start.time, itemId: item.id, text: `No ${missing.join(' or ')} yet for ${title(item)}` })
  }

  const nights = tripDays(trip.startDate, addDays(trip.endDate, -1)).filter((d) => d >= today)
  const covered = (night: string) =>
    items.some((i) => (i.type === 'stay' && itemDays(i).includes(night)) || (i.type === 'flight' && i.start.date <= night && i.end.date > night))
  for (const run of runs(nights.filter((d) => !covered(d)))) {
    add({ id: `hotel-${run[0]}`, kind: 'hotel', date: run[0], text: run.length > 1 ? `No hotel for ${run.length} nights` : 'No hotel for the night' })
  }

  const bare = ahead.filter((d) => d <= trip.endDate && !items.some((i) => i.type !== 'stay' && itemDays(i).includes(d)))
  for (const run of runs(bare)) {
    add({ id: `empty-${run[0]}`, kind: 'empty', date: run[0], text: run.length > 1 ? `Nothing planned for ${run.length} days` : 'Nothing planned yet' })
  }

  const waiting = trip.endDate >= today ? candidates([...placeMap.values()], items).length : 0
  if (waiting) add({ id: 'unplaced', kind: 'unplaced', action: 'places', text: `${waiting} saved ${waiting === 1 ? 'place' : 'places'} without a day` })

  return found
    .sort((a, b) => a.rank - b.rank || (a.date ?? '9').localeCompare(b.date ?? '9') || toMinutes(a.time || '00:00') - toMinutes(b.time || '00:00'))
    .map(({ rank: _, ...check }) => check)
}

/** The same in words, for the assistant. Payments are nobody's business but the travelers'. */
export const checkLines = (checks: Check[]) =>
  checks.filter((c) => c.kind !== 'payment').map(({ date, text }) => [date && formatDay(date), text].filter(Boolean).join(': '))
