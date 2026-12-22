import type { Planner } from '../../hooks/usePlanner'
import type { Place } from '../../lib/types'
import { Sheet } from '../Sheet'
import { SlotPicker } from './SlotPicker'

interface Props {
  plan: Planner
  place: Place
  date?: string
  time?: string
  onAdd?: () => void
  onClose: () => void
}

/** Picks a day and time for one place. */
export function ScheduleSheet({ plan, place, date, time, onAdd, onClose }: Props) {
  const onDone = () => {
    onAdd?.()
    onClose()
  }
  return (
    <Sheet title={place.name} closeLabel="Cancel" onClose={onClose}>
      <SlotPicker plan={plan} place={place} date={date} time={time} onDone={onDone} />
    </Sheet>
  )
}
