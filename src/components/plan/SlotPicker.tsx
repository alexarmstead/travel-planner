import type { Planner } from '../../hooks/usePlanner'
import type { Place } from '../../lib/types'

interface Props {
  plan: Planner
  place: Place
  /** Chosen beforehand, such as by tapping an empty hour. */
  date?: string
  time?: string
  /** After the place is on the calendar. */
  onDone: () => void
}

/** Suggested times for a place, one tap each, and any other day or time. */
export function SlotPicker({ plan, place, date = plan.focusDay, time, onDone }: Props) {
  const add = () => {
    plan.schedulePlace(place, date, time)
    onDone()
  }
  return <button className="btn btn-primary w-full" onClick={add}>Add</button>
}
