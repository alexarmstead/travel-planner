import type { Planner } from '../../hooks/usePlanner'
import type { Block } from '../../lib/grid'
import type { Leg } from '../../lib/travel'
import { Icon } from '../Icons'
import { Tight } from './TravelRow'
import { HOUR_PX } from './useGridDrag'

const TAG_MIN = 22

/** Travel time in the space above a plan on the clock. A short gap has room for "Tight" only. */
export function TravelTag({ plan, leg, block }: { plan: Planner; leg: Leg; block: Block }) {
  const { text, tight } = plan.travel.timeOf(leg)
  const room = leg.gap === null ? block.top >= TAG_MIN : leg.gap >= TAG_MIN
  if (!text || (!room && !tight)) return null
  return (
    <button
      className="absolute z-[1] flex h-4 items-center gap-1 overflow-hidden px-1 text-[0.6875rem] whitespace-nowrap text-muted"
      style={{ top: (block.top / 60) * HOUR_PX - 16, left: `${(block.column / block.columns) * 100}%`, maxWidth: `${100 / block.columns}%` }}
      aria-label={`${text} to ${leg.to.name}${tight ? ', tight' : ''}`}
      onClick={() => plan.openTravel(leg)}
    >
      {tight && <Tight />}
      {room && <span className="overflow-hidden">{text.split(' · ')[0]}</span>}
    </button>
  )
}

/** After the last plan on the clock: the way back to tonight's hotel, always there, with its time once that is known. */
export function BackTag({ plan, leg, block }: { plan: Planner; leg: Leg; block: Block }) {
  const { text, tight } = plan.travel.timeOf(leg)
  const way = text.split(' · ')[0]
  return (
    <button
      className="absolute inset-x-0 z-[1] flex h-5 items-center gap-1 overflow-hidden px-1 text-[0.6875rem] whitespace-nowrap text-muted"
      style={{ top: ((block.top + block.height) / 60) * HOUR_PX + 1 }}
      aria-label={`${way || 'Way'} back to ${leg.to.name}${tight ? ', tight' : ''}`}
      disabled={plan.offline}
      onClick={() => plan.openTravel(leg)}
    >
      {tight && <Tight />}
      <Icon name={plan.travel.timeOf(leg).mode === 'walk' ? 'walk' : 'car'} className="size-3.5 shrink-0" />
      <span className="truncate">{way ? `${way} to ${leg.to.name}` : `To ${leg.to.name}`}</span>
    </button>
  )
}
