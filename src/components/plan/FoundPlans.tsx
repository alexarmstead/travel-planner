import { useState } from 'react'
import type { Planner } from '../../hooks/usePlanner'
import { formatDay } from '../../lib/dates'
import { planFields, planName, type FoundPlan } from '../../lib/foundPlans'
import { hasTwoPlaces, itemCategory, typeNames } from '../../lib/items'
import { formatTime } from '../../lib/times'
import type { ItemFields, Place } from '../../lib/types'
import { KindIcon } from '../Icons'

const nameOf = (f: FoundPlan) => planName(f) || typeNames[f.type]

/** Plans read out of a text, to be added together. One without a day, or on a day outside the trip, asks for it. */
export function FoundPlans({ plan, found, date, onDone }: { plan: Planner; found: FoundPlan[]; date?: string; onDone: () => void }) {
  const [days, setDays] = useState(() => found.map((f) => f.date || date || ''))
  const [off, setOff] = useState<number[]>([])
  const rows = found.map((f, i) => ({ f, day: days[i], on: Boolean(days[i]) && !off.includes(i) }))
  /** Days outside the trip are said with their year, as a wrong one is easy to miss. */
  const dayText = (day: string) => (plan.days.includes(day) ? formatDay(day) : `${formatDay(day)}, ${day.slice(0, 4)}`)
  const wanted = rows.filter((r) => r.on)

  const add = () => {
    // The same new place in two plans is saved once.
    const kept = new Map<string, Place>()
    const keep = (place?: Place) => {
      if (!place) return undefined
      const key = `${place.name} ${place.lat} ${place.lng}`
      if (!kept.has(key)) kept.set(key, plan.withId(place))
      return kept.get(key)
    }
    plan.addPlans(wanted.map(({ f, day }): { name: string; fields: ItemFields } => ({
      name: nameOf(f),
      fields: planFields({ ...f, atPlace: keep(f.atPlace), toPlace: keep(f.toPlace) }, day, plan.allItems),
    })))
    onDone()
  }
  const toggle = (i: number) => setOff((now) => (now.includes(i) ? now.filter((n) => n !== i) : [...now, i]))

  return (
    <>
      <ul aria-label="Found plans" className="divide-y divide-line">
        {rows.map(({ f, day, on }, i) => (
          <li key={i} className="py-1">
            <label className="flex min-h-14 items-center gap-3 py-1">
              <input type="checkbox" className="size-5 shrink-0 accent-accent" checked={on} disabled={!day} onChange={() => toggle(i)} />
              <span className="kind" data-cat={itemCategory(f.type)}><KindIcon kind={itemCategory(f.type)} /></span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium break-words">{nameOf(f)}</span>
                {lines(f, day, dayText).map((line) => <span key={line} className="block text-sm break-words text-muted">{line}</span>)}
              </span>
            </label>
            {!plan.days.includes(f.date) && (
              <select className="field select mb-2" aria-label={`Day for ${nameOf(f)}`} value={day} onChange={(e) => setDays(days.map((d, n) => (n === i ? e.target.value : d)))}>
                {f.date ? <option value={f.date}>{dayText(f.date)}</option> : <option value="">Choose a day</option>}
                {plan.days.map((d) => <option key={d} value={d}>{formatDay(d)}</option>)}
              </select>
            )}
          </li>
        ))}
      </ul>
      <button className="btn btn-primary mt-3 w-full py-2" disabled={plan.offline || !wanted.length} onClick={add}>
        {rows.length === 1 && rows[0].day ? `Add ${nameOf(found[0])} to ${dayText(rows[0].day)}` : `Add ${wanted.length} to plan`}
      </button>
    </>
  )
}

function lines(f: FoundPlan, day: string, dayText: (day: string) => string): string[] {
  const last = f.endDate && f.endDate > day ? formatDay(f.endDate) : ''
  const ends = [last, f.endTime && formatTime(f.endTime)].filter(Boolean).join(', ')
  const when = [day && [dayText(day), f.time && formatTime(f.time)].filter(Boolean).join(', '), ends].filter(Boolean).join(' – ')
  const way = [f.atPlace?.name ?? f.from, f.toPlace?.name ?? f.to].filter(Boolean).join(' to ')
  const where = hasTwoPlaces(f.type) ? way : f.atPlace ? f.atPlace.address : f.place && `${f.place} (no place found)`
  return [when, where, f.confirmation && `Confirmation ${f.confirmation}`].filter((line): line is string => Boolean(line))
}
