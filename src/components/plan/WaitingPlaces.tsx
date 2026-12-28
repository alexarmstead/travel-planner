import { useState } from 'react'
import type { Planner } from '../../hooks/usePlanner'
import { defaultMinutes, typeForCategory } from '../../lib/items'
import { kindNames, kindOf, kinds } from '../../lib/kinds'
import { candidates } from '../../lib/suggest'
import type { Category } from '../../lib/types'
import { Icon, KindIcon } from '../Icons'
import { useTrayDrag } from './useTrayDrag'

/**
 * Saved places that have no day yet, beside the calendar. Each can be held and carried onto a day or a time,
 * tapped to have the calendar to itself, or all of them arranged at once.
 */
export function WaitingPlaces({ plan }: { plan: Planner }) {
  const { box, start, ignoreClick } = useTrayDrag(plan)
  const [kind, setKind] = useState<Category>()
  const all = candidates(plan.places, plan.allItems)
  const present = kinds.filter((k) => all.some((p) => kindOf(p.category) === k))
  const shown = kind ? all.filter((p) => kindOf(p.category) === kind) : all
  return (
    <div ref={box} className="flex min-h-0 flex-1 flex-col bg-ground">
      <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto px-3 pt-14 pb-2 [scrollbar-width:none]">
        <button className="time-chip font-medium" aria-pressed={!kind} onClick={() => setKind(undefined)}>All {all.length}</button>
        {present.length > 1 && present.map((k) => (
          <button key={k} className="time-chip" aria-label={kindNames[k]} aria-pressed={kind === k} onClick={() => setKind(kind === k ? undefined : k)}>
            <KindIcon kind={k} className="size-5" />
          </button>
        ))}
      </div>
      <ul aria-label="Places without a day" className="min-h-0 flex-1 space-y-1.5 overflow-y-auto overscroll-contain px-3 pb-3">
        {shown.map((place) => (
          <li key={place.id}>
            <button
              className="waiting grid-plan"
              disabled={plan.offline}
              onContextMenu={(e) => e.preventDefault()}
              onPointerDown={(e) => start(e, place.name, (day, time) => plan.dropPlace(place, day, time), { minutes: defaultMinutes(typeForCategory(place.category)) })}
              onClick={() => ignoreClick() || plan.schedule(place)}
            >
              <span className="kind" data-cat={place.category}><KindIcon kind={place.category} className="size-4" /></span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{place.name || 'Unnamed place'}</span>
                <span className="block truncate text-sm text-muted">{place.address || kindNames[place.category]}</span>
              </span>
              <Icon name="grip" className="size-5 text-muted" />
            </button>
          </li>
        ))}
        {plan.loaded && all.length === 0 && <li className="py-6 text-muted">Every saved place has a day.</li>}
      </ul>
      {all.length > 1 && (
        <div className="shrink-0 border-t border-line px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          <button className="btn w-full border border-accent text-accent" disabled={plan.offline} onClick={() => plan.setSheet({ kind: 'arrange' })}>
            Arrange these around my plans
          </button>
        </div>
      )}
    </div>
  )
}
