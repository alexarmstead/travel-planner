import type { PlaceFinder } from '../../hooks/usePlaceFinder'
import type { Planner } from '../../hooks/usePlanner'
import type { Shared } from '../../hooks/useShared'
import { Agenda } from './Agenda'
import { PlacesList } from './PlacesList'
import { TimeGrid } from './TimeGrid'
import { Toolbar } from './Toolbar'

/** The calendar or the places, whichever tab is open. */
export function PlanPane({ plan, finder, shared }: { plan: Planner; finder: PlaceFinder; shared: Shared }) {
  if (plan.tab === 'places') return <PlacesList plan={plan} finder={finder} shared={shared} />
  // The agenda scrolls its toolbar away, which leaves small screens more room.
  if (plan.view === 'agenda') return <Agenda plan={plan} />
  return (
    <>
      <Toolbar plan={plan} />
      <TimeGrid plan={plan} />
    </>
  )
}
