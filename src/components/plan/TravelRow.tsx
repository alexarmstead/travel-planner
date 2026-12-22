import type { Planner } from '../../hooks/usePlanner'
import type { Leg } from '../../lib/travel'
import { Icon } from '../Icons'

const other = { drive: 'walk', walk: 'drive' } as const

export function Tight() {
  return <span className="tight shrink-0 rounded px-1.5 font-semibold">Tight</span>
}

/** The way between two plans. A tap switches between driving and walking; typed minutes open instead. */
export function TravelRow({ plan, leg }: { plan: Planner; leg: Leg }) {
  const { mode, own, text, tight, finding } = plan.travel.timeOf(leg)
  // Without a connection nothing can be calculated or typed.
  if (!text && plan.offline) return null
  const open = () => plan.openTravel(leg)
  const where = leg.edge === 'out' ? ` from ${leg.from.name}` : leg.edge === 'back' ? ` to ${leg.to.name}` : ''
  return (
    <li className="travel flex items-center text-sm text-muted">
      <button
        className="flex min-h-11 min-w-0 flex-1 items-center gap-2 pl-7 text-left"
        disabled={plan.offline}
        title={text && !own ? `Switch to ${other[mode]}` : undefined}
        onClick={() => (text && !own ? plan.chooseTravel(leg, { mode: other[mode] }) : open())}
      >
        <span className="min-w-0 truncate">{text || (finding ? 'Finding travel time' : 'Add travel time')}{where}</span>
        {tight && <Tight />}
      </button>
      {text && (
        <button className="btn btn-quiet w-11 px-0" aria-label={`Edit travel to ${leg.to.name}`} disabled={plan.offline} onClick={open}>
          <Icon name="edit" />
        </button>
      )}
    </li>
  )
}
