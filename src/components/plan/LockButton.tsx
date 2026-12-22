import type { Planner } from '../../hooks/usePlanner'
import type { Item } from '../../lib/types'
import { LockIcon } from '../Icons'

export function LockButton({ plan, item, small }: { plan: Planner; item: Item; small?: boolean }) {
  const locked = item.status === 'locked'
  return (
    <button
      className={`grid shrink-0 place-items-center rounded-lg ${small ? 'size-7' : 'size-11'}`}
      aria-label={`Locked in, ${plan.titleOf(item)}`}
      aria-pressed={locked}
      disabled={plan.offline}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={() => plan.toggleStatus(item)}
    >
      <LockIcon locked={locked} className={small ? 'size-4' : 'size-5'} />
    </button>
  )
}
