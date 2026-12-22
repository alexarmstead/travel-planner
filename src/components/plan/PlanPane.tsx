import type { Assistant } from '../../hooks/useAssistant'
import type { PlaceFinder } from '../../hooks/usePlaceFinder'
import type { Planner } from '../../hooks/usePlanner'
import type { Shared } from '../../hooks/useShared'
import { AssistantPane } from './AssistantPane'
import { Agenda } from './Agenda'
import { CostsPane } from './CostsPane'
import { Overview } from './Overview'
import { PlacesList } from './PlacesList'
import { TimeGrid } from './TimeGrid'
import { Toolbar } from './Toolbar'

/** The calendar, the places or the costs, whichever tab is open. */
export function PlanPane({ plan, finder, shared, assistant }: { plan: Planner; finder: PlaceFinder; shared: Shared; assistant: Assistant }) {
  if (plan.tab === 'places') return <PlacesList plan={plan} finder={finder} shared={shared} />
  if (plan.tab === 'costs') return <CostsPane plan={plan} />
  if (plan.tab === 'assistant') return <AssistantPane plan={plan} assistant={assistant} />
  if (plan.tab === 'overview') return <Overview plan={plan} />
  // The agenda scrolls its toolbar away, which leaves small screens more room.
  if (plan.view === 'agenda') return <Agenda plan={plan} />
  return (
    <>
      <Toolbar plan={plan} />
      <TimeGrid plan={plan} />
    </>
  )
}
