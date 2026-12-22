import { useEffect, useRef, useState } from 'react'
import { knownHours } from '../../hooks/useHours'
import type { Planner } from '../../hooks/usePlanner'
import { addDays, daysBetween, formatDay } from '../../lib/dates'
import { blankItem } from '../../lib/draft'
import type { Hours } from '../../lib/hours'
import { changeEndTime } from '../../lib/items'
import { nearestTimes, openNights, suggestSlots } from '../../lib/slots'
import { formatTime, toMinutes } from '../../lib/times'
import type { ItemFields, Place } from '../../lib/types'
import { Icon } from '../Icons'
import { DayChips } from './DayChips'

interface Props {
  plan: Planner
  place: Place
  /** Chosen beforehand, such as by tapping an empty hour. */
  date?: string
  time?: string
  /** After the place is on the calendar. */
  onDone: () => void
  /** Opening hours, where the page around this has them. */
  hours?: Hours
  /** What a booking said about the end, which goes with the chosen time or first night only. */
  endTime?: string
  endDate?: string
  /** Other details to keep, such as a confirmation number. */
  more?: Partial<ItemFields>
}

/** Suggestions this close to the time already chosen are no real choice. */
const APART = 90

export const whenText = (date: string, time = '') => (time ? `${formatDay(date)}, ${formatTime(time)}` : formatDay(date))
export const nightsText = (nights: number) => (nights === 1 ? '1 night' : `${nights} nights`)

/** Suggested times for a place, one tap each, and any other day or time. */
export function SlotPicker(props: Props) {
  const { plan, place, onDone } = props
  return (
    <div>
      {place.category === 'transport' ? (
        <button className="btn btn-primary w-full" disabled={plan.offline} onClick={() => plan.newItem({ place: plan.withId(place), date: props.date, time: props.time, onAdd: onDone })}>
          Add a flight or transfer
        </button>
      ) : place.category === 'stay' ? <Nights {...props} /> : <Times {...props} />}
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

function Times({ plan, place, date, time, endTime, more, hours = knownHours(place.id), onDone }: Props) {
  const context = { ...plan.slotContext, hours }
  const preset = date && time ? { date, time } : undefined
  const slots = suggestSlots(place, { ...context, date, time: date ? undefined : time }).filter((s) => !preset || Math.abs(toMinutes(s.time) - toMinutes(preset.time)) >= APART)
  const [other, setOther] = useState(false)
  const add = (day: string, at: string) => {
    const fields = blankItem({ date: day, time: at, place }, plan.allItems)
    const end = endTime && at && at === time ? changeEndTime(fields, endTime) : fields.end
    plan.schedulePlace(place, day, at, { ...more, end })
    onDone()
  }
  const open = other || (!preset && slots.length === 0)
  return (
    <>
      {preset && (
        <button className="btn btn-primary w-full" disabled={plan.offline} onClick={() => add(preset.date, preset.time)}>
          Add to {whenText(preset.date, preset.time)}
        </button>
      )}
      {slots.length > 0 && (
        <ul aria-label="Suggested times" className={`space-y-1.5 ${preset ? 'mt-3' : ''}`}>
          {slots.map((slot) => (
            <li key={`${slot.date} ${slot.time}`}>
              <button className="slot" data-cat={place.category} disabled={plan.offline} aria-label={`Add to ${whenText(slot.date, slot.time)}`} onClick={() => add(slot.date, slot.time)}>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{formatDay(slot.date)}</span>
                  {slot.reason && <span className="block truncate text-sm text-muted">{slot.reason}</span>}
                </span>
                <span className="shrink-0 font-medium tabular-nums">{formatTime(slot.time)}</span>
                <Icon name="plus" className="size-5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {open ? (
        <OtherTime plan={plan} place={place} date={date ?? slots[0]?.date} time={time} hours={hours} onAdd={add} />
      ) : (
        <button className="btn btn-quiet mt-1 w-full" onClick={() => setOther(true)}>Another time</button>
      )}
    </>
  )
}

function OtherTime({ plan, place, date, time = '', hours, onAdd }: { plan: Planner; place: Place; date?: string; time?: string; hours?: Hours; onAdd: (date: string, time: string) => void }) {
  const [day, setDay] = useState(date ?? plan.focusDay)
  const [at, setAt] = useState(time)
  const box = useRef<HTMLElement>(null)
  useEffect(() => {
    // Newer browsers answer with a promise, which an effect must not return.
    box.current?.scrollIntoView({ block: 'nearest' })
  }, [])
  const times = nearestTimes(place, day, { ...plan.slotContext, hours })
  return (
    <section ref={box} aria-label="Another time" className="mt-3 scroll-mb-4">
      <DayChips label="Day" days={plan.days} value={day} onChange={setDay} />
      <div role="group" aria-label="Time" className="mt-2 flex flex-wrap gap-1.5">
        {['', ...times].map((t) => (
          <button key={t} type="button" className="time-chip" aria-pressed={t === at} onClick={() => setAt(t)}>{t ? formatTime(t) : 'Any time'}</button>
        ))}
        <input type="time" className="field w-32 flex-none" aria-label="Exact time" value={at} onChange={(e) => setAt(e.target.value)} />
      </div>
      <button className="btn btn-primary mt-3 w-full" disabled={plan.offline} onClick={() => onAdd(day, at)}>Add to {whenText(day, at)}</button>
    </section>
  )
}

/** Check-in and nights for a hotel. */
function Nights({ plan, place, date, time, endDate, more, onDone }: Props) {
  const nightsFrom = (day?: string) => openNights({ ...plan.slotContext, date: day })
  const [chosen, setChosen] = useState(() => (date && endDate && endDate > date ? { date, nights: daysBetween(date, endDate) } : nightsFrom(date)))
  const { date: from, nights } = chosen
  const until = addDays(from, nights)
  const step = (by: number) => setChosen({ date: from, nights: Math.max(1, nights + by) })
  const add = () => {
    plan.scheduleStay(place, from, nights, more, time)
    onDone()
  }
  return (
    <>
      <p className="text-sm text-muted">Check-in</p>
      <DayChips label="Check-in" days={plan.days.length > 1 ? plan.days.slice(0, -1) : plan.days} value={from} onChange={(day) => setChosen(nightsFrom(day))} />
      <div role="group" aria-label="Nights" className="mt-2 flex items-center justify-between">
        <span className="text-muted">Check-out {formatDay(until)}</span>
        <span className="flex items-center">
          <button type="button" className="btn btn-quiet w-11 px-0 text-xl" aria-label="One night less" disabled={nights === 1} onClick={() => step(-1)}>−</button>
          <span className="min-w-18 text-center tabular-nums">{nightsText(nights)}</span>
          <button type="button" className="btn btn-quiet w-11 px-0 text-xl" aria-label="One night more" onClick={() => step(1)}>+</button>
        </span>
      </div>
      <button className="btn btn-primary mt-2 w-full" disabled={plan.offline} onClick={add}>Add {nightsText(nights)} from {formatDay(from)}</button>
    </>
  )
}
