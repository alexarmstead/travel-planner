import type { Planner } from '../../hooks/usePlanner'
import { Icon, KindIcon } from '../Icons'

/** A trip with nothing in it yet: the three usual ways to begin. */
export function StartCard({ plan }: { plan: Planner }) {
  if (!plan.loaded || plan.unknown || plan.viewer || plan.allItems.length > 0 || plan.places.length > 0) return null
  return (
    <div className="@container shrink-0">
    <section aria-label="Start planning" className="mx-4 mt-1 mb-3 grid gap-2 @min-[34rem]:grid-cols-3">
      <button className="start" disabled={plan.offline} onClick={() => plan.openAdd()}>
        <span className="kind" data-cat="activity"><Icon name="paste" className="size-4.5" /></span>
        <span><b>Paste a list</b><span>Places, a link or a booking</span></span>
      </button>
      <button className="start" disabled={plan.offline} onClick={() => plan.newItem({ date: plan.trip.startDate, type: 'stay' })}>
        <span className="kind" data-cat="stay"><KindIcon kind="stay" className="size-4.5" /></span>
        <span><b>Where you’re staying</b><span>A hotel and its nights</span></span>
      </button>
      <button className="start" disabled={plan.offline} onClick={() => plan.newItem({ date: plan.trip.startDate, type: 'flight' })}>
        <span className="kind" data-cat="transport"><KindIcon kind="transport" className="size-4.5" /></span>
        <span><b>How you get there</b><span>A flight or a transfer</span></span>
      </button>
    </section>
    </div>
  )
}
