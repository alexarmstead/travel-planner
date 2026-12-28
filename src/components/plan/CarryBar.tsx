import type { Planner } from '../../hooks/usePlanner'
import { addDays, daysBetween, formatRange } from '../../lib/dates'
import { defaultMinutes, typeForCategory } from '../../lib/items'
import { kindNames } from '../../lib/kinds'
import { nightsText } from '../../lib/nights'
import { whenText } from '../../lib/whenText'
import { Icon, KindIcon } from '../Icons'
import { useTrayDrag } from './useTrayDrag'

/** The days on show while a place is carried, and the way to earlier and later ones, the trip's own or not. */
export function CarryDays({ plan }: { plan: Planner }) {
  const { carry } = plan
  if (!carry) return null
  return (
    <div className="flex shrink-0 items-center gap-1 px-1.5 pb-1">
      <button className="btn btn-quiet w-11 px-0" aria-label="Earlier days" onClick={() => plan.pageCarry(-1)}><Icon name="back" /></button>
      <h2 className="min-w-0 flex-1 truncate text-center font-serif text-xl" aria-live="polite">{formatRange(carry.from, addDays(carry.from, carry.count - 1))}</h2>
      <button className="btn btn-quiet w-11 px-0" aria-label="Later days" onClick={() => plan.pageCarry(1)}><Icon name="chevron" className="size-5" /></button>
    </div>
  )
}

/** The place being carried: first to drag onto the calendar, then, once it is there, to finish or take back. */
export function CarryBar({ plan, className = '' }: { plan: Planner; className?: string }) {
  const { box, start } = useTrayDrag(plan)
  const { carry, carried } = plan
  if (!carry) return null
  const { place } = carry
  const name = place.name || 'Unnamed place'
  const nights = carried?.type === 'stay' ? daysBetween(carried.start.date, carried.end.date) : 0
  const setNights = (next: number) => carried && void plan.updateItem(carried.id, { end: { ...carried.end, date: addDays(carried.start.date, next) } })
  return (
    <section ref={box} aria-label={`Adding ${name}`} className={`carry flex shrink-0 flex-wrap items-center gap-x-1 border-t border-line bg-surface ${className}`}>
      {carried ? (
        <>
          <span className="min-w-20 flex-1 pl-1 leading-tight">
            <span className="block truncate font-medium">{name}</span>
            <span className="block text-sm text-muted">{whenText(carried)}</span>
          </span>
          {nights > 0 && (
            <span role="group" aria-label="Nights" className="flex items-center">
              <button className="btn btn-quiet w-11 px-0 text-xl" aria-label="One night less" disabled={plan.offline || nights === 1} onClick={() => setNights(nights - 1)}>−</button>
              <span className="tabular-nums">{nightsText(nights)}</span>
              <button className="btn btn-quiet w-11 px-0 text-xl" aria-label="One night more" disabled={plan.offline} onClick={() => setNights(nights + 1)}>+</button>
            </span>
          )}
          <button className="btn btn-quiet px-2" disabled={plan.offline} onClick={plan.liftCarried}>Undo</button>
          <button className="btn btn-primary px-3" onClick={plan.endCarry}>Done</button>
        </>
      ) : (
        <>
          <button
            className="waiting carried min-w-0 flex-1"
            disabled={plan.offline}
            aria-label={`Drag ${name} onto the calendar`}
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={(e) => start(e, name, plan.dropCarried, { minutes: defaultMinutes(typeForCategory(place.category)), now: true })}
            // From the keyboard, which cannot drag, it lands on the first day shown.
            onClick={(e) => e.detail === 0 && plan.dropCarried(carry.from, '')}
          >
            <span className="kind" data-cat={place.category}><KindIcon kind={place.category} className="size-4" /></span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{name}</span>
              <span className="block truncate text-sm text-muted">{place.address || kindNames[place.category]}</span>
            </span>
            <Icon name="grip" className="size-5 text-muted" />
          </button>
          <button className="btn btn-quiet px-3" onClick={plan.endCarry}>Cancel</button>
        </>
      )}
    </section>
  )
}
