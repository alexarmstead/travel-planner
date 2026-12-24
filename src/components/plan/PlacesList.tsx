import { Fold } from '../place/Fold'
import type { PlaceFinder } from '../../hooks/usePlaceFinder'
import type { Planner } from '../../hooks/usePlanner'
import type { Shared } from '../../hooks/useShared'
import { groupOrder, kindNames, kindOf } from '../../lib/kinds'
import { unscheduled } from '../../lib/pins'
import type { Place } from '../../lib/types'
import { Icon, KindIcon } from '../Icons'
import { SharedList } from './SharedList'
import { useScrollToSelected } from './useScrollToSelected'

const plurals: Record<string, string> = { Activity: 'Activities', Winery: 'Wineries', Restaurant: 'Restaurants', Hotel: 'Hotels' }

export function PlacesList({ plan, finder, shared }: { plan: Planner; finder: PlaceFinder; shared: Shared }) {
  const box = useScrollToSelected(plan.selection)
  const wanted = new Set(unscheduled(plan.places, plan.allItems))
  return (
    <div ref={box} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-6">
      <SharedList shared={shared} finder={finder} offline={plan.offline} />
      {plan.loaded && plan.places.length === 0 && <p className="py-6 text-muted">No saved places yet.</p>}
      {groupOrder.map((kind) => (
        <Group key={kind} plan={plan} title={plurals[kindNames[kind]] ?? kindNames[kind]} wanted={wanted} places={plan.places.filter((p) => kindOf(p.category) === kind)} />
      ))}
      {plan.archivedPlaces.length > 0 && (
        <div className="mt-4 border-y border-line">
          <Fold title={`Archived (${plan.archivedPlaces.length})`}>
            <ul aria-label="Archived" className="divide-y divide-line pb-2">
              {[...plan.archivedPlaces].sort((a, b) => a.name.localeCompare(b.name)).map((place) => (
                <li key={place.id} className="flex items-center">
                  <button className="flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2 text-left" onClick={() => plan.setSheet({ kind: 'place', id: place.id })}>
                    <span className="kind" data-cat={place.category}><KindIcon kind={place.category} className="size-4" /></span>
                    <span className="min-w-0 break-words">{place.name || 'Unnamed place'}</span>
                  </button>
                  <button className="btn btn-quiet shrink-0 px-3" disabled={plan.offline} onClick={() => plan.archivePlace(place, false)}>Restore</button>
                </li>
              ))}
            </ul>
          </Fold>
        </div>
      )}
    </div>
  )
}

function Group({ plan, title, places, wanted }: { plan: Planner; title: string; places: Place[]; wanted: Set<Place> }) {
  if (places.length === 0) return null
  // Places still waiting for a day come first.
  const sorted = [...places].sort((a, b) => Number(wanted.has(b)) - Number(wanted.has(a)) || a.name.localeCompare(b.name))
  return (
    <section className="pt-3">
      <h2 className="text-sm text-muted">{title}</h2>
      <ul aria-label={title} className="mt-1 divide-y divide-line rounded-xl bg-surface">
        {sorted.map((place) => (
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
              <span className="kind" data-cat={place.category}><KindIcon kind={place.category} className="size-4" /></span>
              <span className="min-w-0">
                <span className="block break-words">{place.name || 'Unnamed place'}</span>
                <span className="block truncate text-sm text-muted">{wanted.has(place) ? place.address : 'On the plan'}</span>
              </span>
            </button>
            {/* Only for a place still waiting: one on the plan, tentative or locked in, gets another time from its own page. */}
            {wanted.has(place) && (
              <button className="btn btn-quiet shrink-0 px-3" disabled={plan.offline} onClick={() => plan.schedule(place)}>
                Add to day
              </button>
            )}
            <button className="btn btn-quiet size-11 shrink-0 p-0 text-muted" aria-label="Archive" disabled={plan.offline} onClick={() => plan.archivePlace(place)}>
              <Icon name="archive" className="size-5" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
