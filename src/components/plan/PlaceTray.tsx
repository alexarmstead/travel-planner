import type { Planner } from '../../hooks/usePlanner'
import { defaultMinutes, typeForCategory } from '../../lib/items'
import { candidates } from '../../lib/suggest'
import { KindIcon } from '../Icons'
import { useTrayDrag } from './useTrayDrag'

/** Saved places that have no day yet. Drag one onto a day, or tap it to have the calendar to itself. */
export function PlaceTray({ plan }: { plan: Planner }) {
  const { box, start, ignoreClick } = useTrayDrag(plan)
  const places = candidates(plan.places, plan.allItems)
  if (places.length === 0 || plan.viewer) return null
  return (
    <div ref={box} role="group" aria-label="Places to add" className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto py-1 pr-4 pl-1 [scrollbar-width:none]">
      {places.length > 1 && (
        <button className="chip pl-3.5 font-medium text-accent" disabled={plan.offline} onClick={() => plan.setSheet({ kind: 'arrange' })}>Arrange</button>
      )}
      {places.map((place) => (
        <button
          key={place.id}
          className="chip"
          data-cat={place.category}
          disabled={plan.offline}
          onPointerDown={(e) => start(e, place.name, (day, time) => plan.dropPlace(place, day, time), { minutes: defaultMinutes(typeForCategory(place.category)) })}
          onContextMenu={(e) => e.preventDefault()}
          onClick={() => ignoreClick() || plan.schedule(place)}
        >
          <span className="kind"><KindIcon kind={place.category} className="size-4" /></span>
          <span className="truncate">{place.name}</span>
        </button>
      ))}
    </div>
  )
}
