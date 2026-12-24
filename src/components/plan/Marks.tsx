import type { Planner } from '../../hooks/usePlanner'
import { paidState } from '../../lib/costs'
import type { Item } from '../../lib/types'
import { Icon } from '../Icons'

/** Small signs on a plan beside its lock: a reservation made, and a price paid in full or in part. */
export function Marks({ plan, item, className = '' }: { plan: Planner; item: Item; className?: string }) {
  const paid = paidState(plan.costs.find((c) => c.itemId === item.id))
  if (!item.reserved && !paid) return null
  return (
    <span className={`marks ${className}`}>
      {item.reserved && <span role="img" aria-label="Reserved"><Icon name="booked" className="size-3.5" /></span>}
      {paid && <span role="img" aria-label={paid === 'paid' ? 'Paid' : 'Partly paid'} data-part={paid === 'part' || undefined}><Icon name="paid" className="size-3.5" /></span>}
    </span>
  )
}
