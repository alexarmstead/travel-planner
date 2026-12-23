import { addDays, daysBetween, weekdayIndex, weekOf } from './dates'
import { itemDays } from './items'
import { shiftWhen, toMinutes } from './times'
import type { Item, When } from './types'

export type View = 'day' | '3day' | '7day' | 'week' | 'trip' | 'agenda'

/** The most days the clock shows side by side. */
const MOST = 7

/**
 * The days a view shows around the focused day. A week is Monday to Sunday, whatever day the trip starts,
 * and three days never show a Saturday without its Sunday when they can help it. Seven days start on the trip's
 * first day: the whole of a trip of a week or less, and of a longer one the seven that hold the focused day.
 */
export function visibleDays(days: string[], focus: string, view: View): string[] {
  if (view === 'agenda' || view === 'trip') return days
  if (view === 'week') return weekOf(focus || days[0])
  const at = Math.max(0, days.indexOf(focus))
  if (view === 'day') return days.slice(at, at + 1)
  if (view === '7day') return days.slice(at - (at % MOST), at - (at % MOST) + MOST)
  let from = Math.max(0, Math.min(at, days.length - 3))
  const splitsAfter = weekdayIndex(days[Math.min(from + 2, days.length - 1)]) === 5 && days[from + 3] !== undefined
  const splitsBefore = weekdayIndex(days[from]) === 6 && from > 0 && weekdayIndex(days[from - 1]) === 5
  if ((splitsAfter || splitsBefore) && from > 0) from -= 1
  return days.slice(from, from + 3)
}

/** The Monday-to-Sunday weeks that cover every day of the trip. */
export function tripWeeks(days: string[]): string[][] {
  const weeks: string[][] = []
  for (let day = weekOf(days[0])[0]; day <= days[days.length - 1]; day = addDays(day, 7)) weeks.push(weekOf(day))
  return weeks
}

/** Stays, and anything that ends on a later day, run along the top. */
export const isBar = (item: Item) => item.type === 'stay' || item.end.date > item.start.date

export interface Bar {
  item: Item
  from: number
  to: number
  lane: number
}

export function layoutBars(items: Item[], days: string[]): Bar[] {
  const bars: Bar[] = []
  const laneEnds: number[] = []
  const inView = items
    .filter(isBar)
    .map((item) => ({ item, at: itemDays(item).map((d) => days.indexOf(d)).filter((i) => i >= 0) }))
    .filter(({ at }) => at.length > 0)
    .sort((a, b) => a.at[0] - b.at[0] || b.at.length - a.at.length)
  for (const { item, at } of inView) {
    const free = laneEnds.findIndex((end) => end < at[0])
    const lane = free < 0 ? laneEnds.length : free
    laneEnds[lane] = at.at(-1)!
    bars.push({ item, from: at[0], to: at.at(-1)!, lane })
  }
  return bars
}

export interface Block {
  item: Item
  top: number
  height: number
  column: number
  columns: number
}

const DEFAULT_MIN = 60
const SHORTEST_MIN = 30

/** Places a day's timed items in minutes from midnight, side by side where they overlap. */
export function layoutBlocks(items: Item[], day: string): Block[] {
  const blocks = items
    .filter((i) => !isBar(i) && i.start.time && i.start.date === day)
    .map((item) => {
      const top = toMinutes(item.start.time)
      const length = item.end.time ? toMinutes(item.end.time) - top : DEFAULT_MIN
      return { item, top, height: Math.min(Math.max(length, SHORTEST_MIN), 1440 - top), column: 0, columns: 1 }
    })
    .sort((a, b) => a.top - b.top || b.height - a.height)
  let group: Block[] = []
  let groupEnd = 0
  const close = () => {
    const columns = Math.max(0, ...group.map((b) => b.column)) + 1
    for (const b of group) b.columns = columns
    group = []
  }
  for (const block of blocks) {
    if (block.top >= groupEnd) close()
    const taken = new Set(group.filter((b) => b.top + b.height > block.top).map((b) => b.column))
    while (taken.has(block.column)) block.column++
    group.push(block)
    groupEnd = Math.max(groupEnd, block.top + block.height)
  }
  close()
  return blocks
}

/** Dragging an edge: whole nights for a stay, minutes for anything else. */
export function resizeItem(item: Item, days: number, minutes: number): When {
  if (item.type === 'stay') {
    const nights = Math.max(1, daysBetween(item.start.date, item.end.date) + days)
    return { ...item.end, date: addDays(item.start.date, nights) }
  }
  const from = item.end.time ? item.end : { ...shiftWhen(item.start, 0, DEFAULT_MIN), tz: item.end.tz }
  const length = toMinutes(from.time) + daysBetween(item.start.date, from.date) * 1440 - toMinutes(item.start.time)
  return { ...shiftWhen(item.start, 0, Math.max(15, length + minutes)), tz: item.end.tz }
}
