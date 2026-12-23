import type { Planner } from '../../hooks/usePlanner'
import { Sheet } from '../Sheet'
import { useToBook } from './NightsStrip'
import { WorthALook } from './WorthALook'

/** What is still to be booked or paid: nights without a hotel, tables without a reservation, flights without their details. */
export function ToBookSheet({ plan, onClose }: { plan: Planner; onClose: () => void }) {
  const checks = useToBook(plan)
  return (
    <Sheet title="To book" closeLabel="Done" onClose={onClose}>
      {checks.length > 0 ? <WorthALook plan={plan} checks={checks} all /> : <p className="py-4 text-muted">Everything is booked.</p>}
    </Sheet>
  )
}
