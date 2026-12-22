import { useEffect, useRef } from 'react'
import { knownHours } from '../../hooks/useHours'
import type { Planner } from '../../hooks/usePlanner'
import type { Arrival, Shared } from '../../hooks/useShared'
import { formatDay } from '../../lib/dates'
import { openNights, suggestSlots } from '../../lib/slots'
import { formatTime } from '../../lib/times'
import { Icon } from '../Icons'
import { PlaceLine } from './PlaceLine'
import { nightsText, whenText } from './SlotPicker'

const BUTTONS = 2

/** The place just shared from another app, one tap from the calendar. */
export function ArrivalCard({ plan, shared }: { plan: Planner; shared: Shared }) {
  const arrival = shared.arrivals[0]
  const card = useRef<HTMLElement>(null)
  // Whatever has just come in is shown, however far down the days someone was reading.
  useEffect(() => {
    card.current?.closest('.overflow-y-auto')?.scrollTo({ top: 0 })
  }, [arrival?.key])
  if (!arrival || plan.offline) return null
  const { key, place, when, read } = arrival
  const more = shared.arrivals.length - 1
  return (
    <section ref={card} aria-label={`Just shared: ${place.name}`} className="arrival" data-cat={place.category}>
      <div className="flex items-center gap-3">
        <PlaceLine place={place} note={more ? `Just shared, with ${more} more` : 'Just shared'} />
        <button className="grid size-11 shrink-0 place-items-center" aria-label="Not now" onClick={() => shared.pass(key)}><Icon name="clear" className="size-5" /></button>
      </div>
      <div className="mt-1.5 flex gap-1.5 pr-3">
        {offers(plan, arrival).map(({ top, bottom, label, add }) => (
          <button
            key={label}
            className="arrival-slot"
            aria-label={label}
            onClick={() => {
              add()
              shared.planned(key)
            }}
          >
            <span className="text-sm">{top}</span>
            <span className="font-medium tabular-nums">{bottom}</span>
          </button>
        ))}
        <button className="arrival-slot bg-transparent!" onClick={read ?? (() => plan.schedule(place, { ...when, onAdd: () => shared.planned(key) }))}>
          {read ? 'Add booking' : place.category === 'transport' ? 'Add to a day' : place.category === 'stay' ? 'Other nights' : 'Other time'}
        </button>
      </div>
    </section>
  )
}

/** The best times, one tap each. A time given by the shared page itself stands alone. */
function offers(plan: Planner, { place, when, read }: Arrival) {
  if (read || place.category === 'transport') return []
  if (place.category === 'stay') {
    const { date, nights } = openNights({ ...plan.slotContext, date: when?.date })
    const [top, bottom] = [formatDay(date), nightsText(nights)]
    return [{ top, bottom, label: `Add ${bottom} from ${top}`, add: () => plan.scheduleStay(place, date, nights) }]
  }
  const suggested = suggestSlots(place, { ...plan.slotContext, hours: knownHours(place.id), date: when?.date })
  const slots = when?.time ? [when] : suggested
  return slots.slice(0, BUTTONS).map(({ date, time }) => ({
    top: formatDay(date),
    bottom: formatTime(time),
    label: `Add to ${whenText(date, time)}`,
    add: () => plan.schedulePlace(place, date, time),
  }))
}
