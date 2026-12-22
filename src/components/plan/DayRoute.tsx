import type { Planner } from '../../hooks/usePlanner'
import { formatDay } from '../../lib/dates'
import { dayRoutes } from '../../lib/dayRoutes'
import { Icon } from '../Icons'

/** The day's stops as one route in Google Maps. A long day, or one with a flight in it, has several parts. */
export function DayRoute({ plan, day }: { plan: Planner; day: string }) {
  const urls = dayRoutes(plan.items, day, plan.placeMap)
  return urls.map((url, i) => (
    <a
      key={url}
      className="btn btn-quiet w-11 px-0"
      href={url}
      target="_blank"
      rel="noreferrer"
      aria-label={`${formatDay(day)} in Google Maps${urls.length > 1 ? `, part ${i + 1}` : ''}`}
    >
      <Icon name="route" className="size-5" />
    </a>
  ))
}
