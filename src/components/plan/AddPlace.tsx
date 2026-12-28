import type { Planner } from '../../hooks/usePlanner'
import { formatDay } from '../../lib/dates'
import { formatTime } from '../../lib/times'
import type { ItemFields, Place } from '../../lib/types'

interface Props {
  plan: Planner
  place: Place
  /** Known beforehand, such as from a booking page. */
  date?: string
  time?: string
  /** The last morning of a stay, when that is known too. */
  endDate?: string
  /** Other details to keep, such as a confirmation number. */
  more?: Partial<ItemFields>
  /** Adds it at the day and time already known. */
  onAdd?: () => void
  /** After the place is on the calendar, or saved without a day. */
  onDone: () => void
}

export const dayText = (date: string, time = '') => (time ? `${formatDay(date)}, ${formatTime(time)}` : formatDay(date))

/** Puts one place on the calendar: at once when its day and time are known, otherwise by carrying it there. */
export function AddPlace({ plan, place, date, time, endDate, more, onAdd, onDone }: Props) {
  const known = onAdd && date && time && place.category !== 'transport' && place.category !== 'stay'
  return (
    <div>
      {known && <button className="btn btn-primary mb-1 w-full" disabled={plan.offline} onClick={onAdd}>Add to {dayText(date, time)}</button>}
      <button className={`btn w-full ${known ? 'btn-quiet' : 'btn-primary'}`} disabled={plan.offline} onClick={() => plan.schedule(place, { date, time, endDate, more, onAdd: onDone })}>
        {place.category === 'transport' ? 'Add a flight or transfer' : 'Add to calendar'}
      </button>
      {!place.id && (
        <button
          className="btn btn-quiet mt-1 w-full"
          disabled={plan.offline}
          onClick={() => {
            plan.selectPlace(plan.withId(place).id, 'list')
            onDone()
          }}
        >
          Save without a day
        </button>
      )}
    </div>
  )
}
