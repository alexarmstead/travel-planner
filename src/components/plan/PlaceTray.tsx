import type { Planner } from '../../hooks/usePlanner'
import { candidates } from '../../lib/suggest'
import { useTrayDrag } from './useTrayDrag'

/** Saved places that have no day yet. Drag one onto a day, or tap it to fill in the details. */
export function PlaceTray({ plan }: { plan: Planner }) {
  const { box, start, ignoreClick } = useTrayDrag(plan)
  const places = candidates(plan.places, plan.allItems)
  if (places.length === 0) return null
  return (
    <div ref={box} role="group" aria-label="Places to add" className="flex shrink-0 gap-1.5 overflow-x-auto px-4 py-1 [scrollbar-width:none]">
      {places.map((place) => (
        <button
          key={place.id}
          className="chip"
          data-cat={place.category}
          disabled={plan.offline}
          onPointerDown={(e) => start(e, place)}
          onContextMenu={(e) => e.preventDefault()}
          onClick={() => ignoreClick() || plan.newItem({ place })}
        >
          <span className="dot size-2.5 shrink-0 rounded-full" />
          <span className="truncate">{place.name}</span>
        </button>
      ))}
    </div>
  )
}
