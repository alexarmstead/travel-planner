import type { Planner } from '../../hooks/usePlanner'
import { formatDay } from '../../lib/dates'
import { dayRouteUrls } from '../../lib/results'
import { Icon } from '../Icons'

/** The day's stops as one route in Google Maps. A long day has a second part. */
export function DayRoute({ plan, day }: { plan: Planner; day: string }) {
  const legs = plan.travel.legsOn(day)
  const stops = legs.flatMap((leg, i) => (i && legs[i - 1].to.id === leg.from.id ? [leg.to] : [leg.from, leg.to]))
  const urls = dayRouteUrls(stops)
  return urls.map((url, i) => (
    <a
      key={url}
      className="btn btn-quiet w-11 px-0"
      href={url}
      target="_blank"
      rel="noreferrer"
      aria-label={`${formatDay(day)} in Google Maps${urls.length > 1 ? `, part ${i + 1}` : ''}`}
      onClick={(e) => e.stopPropagation()}
    >
      <Icon name="route" className="size-5" />
    </a>
  ))
}
