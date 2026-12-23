import { useMemo } from 'react'
import type { Planner } from '../../hooks/usePlanner'
import { tripChecks } from '../../lib/checks'
import { formatDay } from '../../lib/dates'
import { nightsText, tripBases } from '../../lib/nights'
import { KindIcon } from '../Icons'

/** The kinds of check that mean something is still to be booked or paid. */
export const TO_BOOK = ['hotel', 'reservation', 'flight', 'payment']

export function useToBook(plan: Planner) {
  const { trip, allItems: items, days, placeMap, costs, today } = plan
  return useMemo(() => tripChecks({ trip, items, days, placeMap, costs, today }).filter((c) => TO_BOOK.includes(c.kind)), [trip, items, days, placeMap, costs, today])
}

/** Where each night is spent: one bar per hotel as long as its stay, and a dashed one for nights with none yet. */
export function NightsStrip({ plan }: { plan: Planner }) {
  const bases = useMemo(() => tripBases(plan.trip.startDate, plan.trip.endDate, plan.allItems, plan.placeMap), [plan.trip, plan.allItems, plan.placeMap])
  const toBook = useToBook(plan)
  if (bases.length === 0 || !plan.loaded) return null
  return (
    <div className="flex shrink-0 items-stretch gap-1 px-3 pb-1.5">
      <div role="group" aria-label="Nights" className="flex min-w-0 flex-1 gap-1">
        {bases.map((base) => {
          const where = [base.town, base.name].filter(Boolean).join(' · ')
          return base.item ? (
            <button
              key={base.from}
              className="plan night"
              style={{ flexGrow: base.nights }}
              data-cat="stay"
              data-status={base.status}
              aria-label={`${where}, ${nightsText(base.nights)} from ${formatDay(base.from)}`}
              onClick={() => plan.openItem(base.item!)}
            >
              <KindIcon kind="stay" className="size-4" />
              <span className="min-w-0 truncate"><b className="font-semibold">{base.town || base.name}</b>{base.town && ` · ${base.name}`}</span>
              <span className="ml-auto shrink-0 pl-1 tabular-nums opacity-80">{base.nights}</span>
            </button>
          ) : (
            <button
              key={base.from}
              className="night night-open"
              style={{ flexGrow: base.nights }}
              aria-label={`No hotel, ${nightsText(base.nights)} from ${formatDay(base.from)}`}
              disabled={plan.offline}
              onClick={() => plan.newItem({ date: base.from, type: 'stay' })}
            >
              <span className="min-w-0 truncate">No hotel</span>
              <span className="ml-auto shrink-0 pl-1 tabular-nums">{base.nights}</span>
            </button>
          )
        })}
      </div>
      {toBook.length > 0 && !plan.viewer && (
        <button className="night flex-none border border-line font-medium text-accent" onClick={() => plan.setSheet({ kind: 'toBook' })}>
          {toBook.length} to book
        </button>
      )}
    </div>
  )
}
