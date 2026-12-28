import type { Assistant } from '../../hooks/useAssistant'
import type { PlaceFinder } from '../../hooks/usePlaceFinder'
import type { Planner } from '../../hooks/usePlanner'
import type { Shared } from '../../hooks/useShared'
import { ArrivalCard } from './ArrivalCard'
import { AssistantPane } from './AssistantPane'
import { Agenda } from './Agenda'
import { CostsPane } from './CostsPane'
import { Overview } from './Overview'
import { PlacesList } from './PlacesList'
import { StartCard } from './StartCard'
import { TimeGrid } from './TimeGrid'
import { TripGrid } from './TripGrid'

/** The calendar, the places or the costs, whichever tab is open. */
export function PlanPane({ plan, finder, shared, assistant }: { plan: Planner; finder: PlaceFinder; shared: Shared; assistant: Assistant }) {
  if (plan.carry) return <TimeGrid plan={plan} />
  if (plan.tab === 'places') return <PlacesList plan={plan} finder={finder} shared={shared} />
  if (plan.tab === 'costs') return <CostsPane plan={plan} />
  if (plan.tab === 'assistant') return <AssistantPane plan={plan} assistant={assistant} />
  if (plan.tab === 'overview') return <Overview plan={plan} />
  const arrival = (
    <>
      <ArrivalCard plan={plan} shared={shared} />
      <StartCard plan={plan} />
    </>
  )
  // In the agenda it scrolls away with the days, which leaves small screens room for the plan.
  if (plan.view === 'agenda') return <Agenda plan={plan}><div className="-mx-4">{arrival}</div></Agenda>
  return (
    <>
      {arrival}
      {plan.view === 'trip' ? <TripGrid plan={plan} /> : <TimeGrid plan={plan} />}
    </>
  )
}
