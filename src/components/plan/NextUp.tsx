import { useEffect, useState } from 'react'
import type { Planner } from '../../hooks/usePlanner'
import { itemCategory } from '../../lib/items'
import { leaveBy, nextPlan } from '../../lib/next'
import { directionsUrl } from '../../lib/results'
import { formatTime } from '../../lib/times'
import { Icon } from '../Icons'

const MINUTE = 60_000

/** During the trip: what is next today, when to set out, and the way there. */
export function NextUp({ plan }: { plan: Planner }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), MINUTE)
    return () => clearInterval(timer)
  }, [])
  const item = nextPlan(plan.allItems, now)
  if (!item) return null
  const place = plan.placeMap.get(item.placeId)
  const leg = plan.travel.legsOn(item.start.date).find((l) => l.item === item && l.edge !== 'back')
  const minutes = leg && plan.travel.timeOf(leg).minutes
  return (
    <section aria-label="Next" className="mx-4 mt-1 mb-2 flex shrink-0 items-center rounded-xl bg-accent text-on-accent" data-cat={itemCategory(item.type)}>
      <button className="min-h-14 min-w-0 flex-1 py-2 pl-4 text-left" onClick={() => plan.openItem(item)}>
        <span className="block truncate font-serif text-lg leading-tight">{plan.titleOf(item)}</span>
        <span className="block text-sm opacity-85">{formatTime(item.start.time)}{minutes ? `, leave by ${leaveBy(item, minutes)}` : ''}</span>
      </button>
      {place && (
        <a className="btn gap-1.5 px-4" href={directionsUrl(place, { mode: leg && plan.travel.timeOf(leg).mode })} target="_blank" rel="noreferrer">
          <Icon name="route" className="size-5" />
          Go
        </a>
      )}
    </section>
  )
}
