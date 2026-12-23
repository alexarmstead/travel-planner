import type { Planner } from '../../hooks/usePlanner'
import { candidates } from '../../lib/suggest'
import { KindIcon } from '../Icons'
import { useToBook } from './NightsStrip'
import { useTrayDrag } from './useTrayDrag'

/** Saved places that have no day yet. Drag one onto a day, or tap it for suggested times. */
export function PlaceTray({ plan }: { plan: Planner }) {
  const { box, start, ignoreClick } = useTrayDrag(plan)
  const places = candidates(plan.places, plan.allItems)
  const toBook = useToBook(plan)
  if ((places.length === 0 && toBook.length === 0) || plan.viewer) return null
  return (
    <div ref={box} role="group" aria-label="Places to add" className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto py-1 pr-4 pl-1 [scrollbar-width:none]">
      {toBook.length > 0 && (
        <button className="chip pl-3.5 font-medium text-accent" onClick={() => plan.setSheet({ kind: 'toBook' })}>{toBook.length} to book</button>
      )}
      {places.length > 1 && (
        <button className="chip pl-3.5 font-medium text-accent" disabled={plan.offline} onClick={() => plan.setSheet({ kind: 'arrange' })}>Arrange</button>
      )}
      {places.map((place) => (
        <button
          key={place.id}
          className="chip"
          data-cat={place.category}
          disabled={plan.offline}
          onPointerDown={(e) => start(e, place.name, (day, time) => plan.dropPlace(place, day, time))}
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
