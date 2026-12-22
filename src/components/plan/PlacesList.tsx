import type { PlaceFinder } from '../../hooks/usePlaceFinder'
import type { Planner } from '../../hooks/usePlanner'
import type { Shared } from '../../hooks/useShared'
import { unscheduled } from '../../lib/pins'
import type { Place } from '../../lib/types'
import { SharedList } from './SharedList'
import { useScrollToSelected } from './useScrollToSelected'

export function PlacesList({ plan, finder, shared }: { plan: Planner; finder: PlaceFinder; shared: Shared }) {
  const box = useScrollToSelected(plan.selection)
  const wanted = unscheduled(plan.places, plan.allItems)
  const planned = plan.places.filter((p) => !wanted.includes(p))
  return (
    <div ref={box} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-6">
      <SharedList shared={shared} finder={finder} offline={plan.offline} />
      {plan.loaded && plan.places.length === 0 && <p className="py-6 text-muted">No saved places yet.</p>}
      <Group plan={plan} title="Want to go" places={wanted} />
      <Group plan={plan} title="On the plan" places={planned} />
    </div>
  )
}

function Group({ plan, title, places }: { plan: Planner; title: string; places: Place[] }) {
  if (places.length === 0) return null
  return (
    <section className="pt-3">
      <h2 className="text-sm text-muted">{title}</h2>
      <ul className="mt-1 divide-y divide-line rounded-xl bg-surface">
        {[...places].sort((a, b) => a.name.localeCompare(b.name)).map((place) => (
          <li
            key={place.id}
            className="flex items-center rounded-xl data-selected:outline-2 data-selected:outline-ink"
            data-selected={plan.selection?.placeIds.includes(place.id) || undefined}
          >
            <button
              className="flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2 pl-3 text-left"
              onClick={() => {
                plan.selectPlace(place.id, 'list')
                plan.setSheet({ kind: 'place', id: place.id })
              }}
            >
              <span className="dot size-3 shrink-0 rounded-full" data-cat={place.category} />
              <span className="min-w-0">
                <span className="block break-words">{place.name || 'Unnamed place'}</span>
                {place.address && <span className="block truncate text-sm text-muted">{place.address}</span>}
              </span>
            </button>
            <button className="btn btn-quiet shrink-0 px-3" disabled={plan.offline} onClick={() => plan.newItem({ place })}>
              Add to day
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
