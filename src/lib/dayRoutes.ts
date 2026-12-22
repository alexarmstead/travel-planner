import { dayRouteUrls } from './results'
import { dayLegs, kmBetween } from './travel'
import type { Item, Place } from './types'

const SAME_SPOT_KM = 0.05

/** A day's stops in order, from last night's stay on. A flight or a transfer starts a new list. */
export function dayStops(items: Item[], day: string, places: Map<string, Place>): Place[][] {
  const parts: Place[][] = []
  for (const { from, to } of dayLegs(items, day, places)) {
    const last = parts.at(-1)?.at(-1)
    if (last && kmBetween(last, from) < SAME_SPOT_KM) parts.at(-1)!.push(to)
    else parts.push([from, to])
  }
  return parts
}

/** The day as routes in Google Maps. */
export const dayRoutes = (items: Item[], day: string, places: Map<string, Place>) => dayStops(items, day, places).flatMap(dayRouteUrls)
