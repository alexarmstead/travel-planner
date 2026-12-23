import { useMemo } from 'react'
import type { Planner } from '../../hooks/usePlanner'
import { tripChecks } from '../../lib/checks'
import { Sheet } from '../Sheet'
import { WorthALook } from './WorthALook'

/** The kinds of check that mean something is still to be booked or paid. */
export const TO_BOOK = ['hotel', 'reservation', 'flight', 'payment']

export function useToBook(plan: Planner) {
  const { trip, allItems: items, days, placeMap, costs, today } = plan
  return useMemo(() => tripChecks({ trip, items, days, placeMap, costs, today }).filter((c) => TO_BOOK.includes(c.kind)), [trip, items, days, placeMap, costs, today])
}

/** What is still to be booked or paid: nights without a hotel, tables without a reservation, flights without their details. */
export function ToBookSheet({ plan, onClose }: { plan: Planner; onClose: () => void }) {
  const checks = useToBook(plan)
  return (
    <Sheet title="To book" closeLabel="Done" onClose={onClose}>
      {checks.length > 0 ? <WorthALook plan={plan} checks={checks} all /> : <p className="py-4 text-muted">Everything is booked.</p>}
    </Sheet>
  )
}
