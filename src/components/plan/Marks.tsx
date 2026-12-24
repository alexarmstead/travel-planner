import type { Planner } from '../../hooks/usePlanner'
import { isPaid } from '../../lib/costs'
import type { Item } from '../../lib/types'
import { Icon } from '../Icons'

/** Small signs on a plan beside its lock: a reservation made, and a price paid. */
export function Marks({ plan, item, className = '' }: { plan: Planner; item: Item; className?: string }) {
  const paid = isPaid(plan.costs.find((c) => c.itemId === item.id))
  if (!item.reserved && !paid) return null
  return (
    <span className={`marks ${className}`}>
      {item.reserved && <span role="img" aria-label="Reserved"><Icon name="booked" className="size-3.5" /></span>}
      {paid && <span role="img" aria-label="Paid"><Icon name="paid" className="size-3.5" /></span>}
    </span>
  )
}
