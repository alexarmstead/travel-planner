import type { Planner } from '../../hooks/usePlanner'
import { Sheet } from '../Sheet'

/** One box for a link, a confirmation or a few words. */
export function AddSheet({ plan, date, time, onClose }: { plan: Planner; date?: string; time?: string; onClose: () => void }) {
  return (
    <Sheet title="Add" closeLabel="Cancel" onClose={onClose}>
      <button className="btn btn-quiet -ml-4" onClick={() => plan.newItem({ date, time })}>Blank plan</button>
    </Sheet>
  )
}
