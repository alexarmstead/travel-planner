import type { Planner } from '../../hooks/usePlanner'
import { directionsUrl } from '../../lib/results'
import { isHome, type Leg } from '../../lib/travel'
import { Icon } from '../Icons'

const other = { drive: 'walk', walk: 'drive' } as const

export function Tight() {
  return <span className="tight shrink-0 rounded px-1.5 font-semibold">Tight</span>
}

/** The way between two plans, on the line between their stops. Its icon switches between driving and walking. */
export function TravelRow({ plan, leg }: { plan: Planner; leg: Leg }) {
  const { mode, own, text, tight, finding } = plan.travel.timeOf(leg)
  // Without a connection nothing can be calculated or typed.
  if (!text && plan.offline) return null
  const open = () => plan.openTravel(leg)
  // Home has a row of its own beside this one, so the way need not name it.
  const where = isHome(leg.from) || isHome(leg.to) ? '' : leg.edge === 'out' ? ` from ${leg.from.name}` : leg.edge === 'back' ? ` to ${leg.to.name}` : ''
  return (
    <li className="stop way text-sm text-muted">
      <span className="when" />
      <button
        className="node"
        disabled={plan.offline || !text || Boolean(own)}
        aria-label={`Switch to ${other[mode]}, ${leg.to.name}`}
        onClick={() => plan.chooseTravel(leg, { mode: other[mode] })}
      >
        <i data-way><Icon name={mode === 'walk' ? 'walk' : 'car'} className="size-4.5" /></i>
      </button>
      <button className="flex min-h-11 min-w-0 flex-1 items-center gap-2 pl-3 text-left" aria-label={text ? `Edit travel to ${leg.to.name}` : undefined} disabled={plan.offline} onClick={open}>
        <span className="min-w-0 truncate">{(where ? text.split(' · ')[0] : text) || (finding ? 'Finding travel time' : 'Add travel time')}{where}</span>
        {tight && <Tight />}
      </button>
      <a className="btn btn-quiet w-11 px-0" href={directionsUrl(leg.to, { from: leg.from, mode })} target="_blank" rel="noreferrer" aria-label={`Directions to ${leg.to.name} in Google Maps`}>
        <Icon name="route" className="size-5" />
      </a>
    </li>
  )
}
