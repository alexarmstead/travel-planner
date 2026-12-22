import { addDays, daysBetween } from './dates'
import { itemDays } from './items'
import { shiftWhen, toMinutes } from './times'
import type { Item, When } from './types'

export type View = 'day' | '3day' | 'week' | 'agenda'
const viewLength = { day: 1, '3day': 3, week: 7 }

/** The days a view shows around the focused day. Weeks count from the first day of the trip. */
export function visibleDays(days: string[], focus: string, view: View): string[] {
  if (view === 'agenda') return days
  const size = viewLength[view]
  const at = Math.max(0, days.indexOf(focus))
  const from = view === 'week' ? at - (at % 7) : Math.max(0, Math.min(at, days.length - size))
  return days.slice(from, from + size)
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
