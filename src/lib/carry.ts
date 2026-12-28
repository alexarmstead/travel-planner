import { addDays, tripDays } from './dates'
import { visibleDays } from './grid'

/** The fewest days shown while a place is carried: a day on either side is one short pull away. */
const FEWEST = 3
const MOST = 7

/**
 * The days to show while a place is carried onto the calendar. They run on without gaps, and may lie before the trip or
 * after it, so that a place someone has been to can be put on the day they went.
 */
export function carryDays(days: string[], focus: string, wide: boolean): { from: string; count: number } {
  const count = wide ? Math.min(MOST, Math.max(FEWEST, days.length)) : FEWEST
  const from = days.includes(focus) ? visibleDays(days, focus, wide ? '7day' : '3day')[0] : focus
  // A longer trip ends in fewer than seven days; the view fills up from the days before rather than run past the end.
  const last = days[days.length - 1]
  const back = days.length >= count && focus <= last && addDays(from, count - 1) > last ? addDays(last, 1 - count) : from
  return { from: back, count }
}

export const daysFrom = (from: string, count: number) => tripDays(from, addDays(from, count - 1))
