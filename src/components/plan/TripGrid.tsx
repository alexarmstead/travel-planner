import type { Planner } from '../../hooks/usePlanner'
import { dayNumber, formatDay, formatShortWeekday, isWeekend } from '../../lib/dates'
import { tripWeeks } from '../../lib/grid'
import { itemCategory, itemsOnDay } from '../../lib/items'
import { formatTime } from '../../lib/times'
import { KindIcon } from '../Icons'
import { useTrayDrag } from './useTrayDrag'

/** The whole trip as weeks, Monday to Sunday. A plan can be carried to another day. */
export function TripGrid({ plan }: { plan: Planner }) {
  const { box, start, ignoreClick } = useTrayDrag(plan)
  const weeks = tripWeeks(plan.days)
  const open = (day: string) => {
    plan.pickDay(day)
    plan.setView('day')
  }
  return (
    <div ref={box} className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-6 select-none">
      <div className="sticky top-0 z-10 grid grid-cols-7 border-b border-line bg-ground text-center text-xs text-muted">
        {weeks[0].map((day) => <span key={day} className="py-1.5" data-weekend={isWeekend(day) || undefined}>{formatShortWeekday(day)}</span>)}
      </div>
      {weeks.map((week) => (
        <div key={week[0]} className="grid grid-cols-7 border-b border-line">
          {week.map((day) => {
            const inTrip = plan.days.includes(day)
            return (
              <div key={day} className="trip-cell" data-drop-day={inTrip ? day : undefined} data-weekend={isWeekend(day) || undefined} data-outside={!inTrip || undefined}>
                <button
                  className={`flex min-h-11 w-full items-center justify-center font-serif text-base tabular-nums ${day === plan.today ? 'text-accent underline decoration-2 underline-offset-3' : ''}`}
                  aria-label={`Open ${formatDay(day)}`}
                  disabled={!inTrip}
                  onClick={() => open(day)}
                >
                  {dayNumber(day)}
                </button>
                {inTrip && itemsOnDay(plan.items, day).map((item) => {
                  const title = plan.titleOf(item)
                  const time = item.type !== 'stay' && item.start.date === day && item.start.time ? formatTime(item.start.time).replace(':00', '') : ''
                  return (
                    <button
                      key={item.id}
                      className="plan grid-plan trip-chip"
                      data-cat={itemCategory(item.type)}
                      data-status={item.status}
                      data-selected={plan.selection?.itemId === item.id || undefined}
                      aria-label={[title, time].filter(Boolean).join(', ')}
                      onContextMenu={(e) => e.preventDefault()}
                      onPointerDown={(e) => plan.offline || start(e, title, (to) => plan.moveToDay(item, to))}
                      onClick={() => ignoreClick() || plan.openItem(item)}
                    >
                      <KindIcon kind={itemCategory(item.type)} className="size-3.5" />
                      <span className="min-w-0 flex-1 truncate">{title}</span>
                    </button>
                  )
                })}
              </div>
            )
          })}
        </div>
      ))}
    </div>
  )
}
