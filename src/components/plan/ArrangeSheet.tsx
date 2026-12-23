import { useEffect, useMemo, useState } from 'react'
import { hoursKnown, loadHours } from '../../hooks/useHours'
import type { Planner } from '../../hooks/usePlanner'
import { formatDay } from '../../lib/dates'
import { blankItem } from '../../lib/draft'
import { takenOn } from '../../lib/gaps'
import { kindNames, kindOf } from '../../lib/kinds'
import { candidates, dayInfos, fallbackPicks, type HoursMap } from '../../lib/suggest'
import { formatTime } from '../../lib/times'
import { KindIcon } from '../Icons'
import { Sheet } from '../Sheet'

/**
 * Fits every saved place without a day around what is already on the calendar: by distance, by kind and by opening
 * hours, worked out on the device. Nothing changes until the button, and the button's work can be undone.
 * It keeps to opening hours without showing them: Google does not allow its hours beside our map.
 */
export function ArrangeSheet({ plan, onClose }: { plan: Planner; onClose: () => void }) {
  const places = useMemo(() => candidates(plan.places, plan.allItems), [plan.places, plan.allItems])
  const [hours, setHours] = useState<HoursMap>(() => hoursKnown(places))
  const [skipped, setSkipped] = useState<Set<string>>(new Set())
  useEffect(() => {
    let live = true
    // Without hours the arrangement still comes, by the usual times for each kind of place.
    loadHours(places, (id, googleId) => plan.updatePlace(id, { googleId })).then((known) => live && setHours(known)).catch(() => undefined)
    return () => {
      live = false
    }
    // Asked once, for the places waiting when the sheet opened.
  }, [])

  const picks = useMemo(() => {
    const ahead = plan.days.filter((d) => d >= plan.today)
    const scope = ahead.length ? ahead : plan.days
    const days = dayInfos(plan.allItems, scope, plan.placeMap, plan.titleOf)
    return fallbackPicks(days, places, hours, takenOn(plan.allItems, scope, plan.placeMap, plan.trip))
  }, [plan.days, plan.today, plan.allItems, plan.placeMap, plan.trip, places, hours])

  const left = places.filter((p) => !picks.some((pick) => pick.placeId === p.id))
  const chosen = picks.filter((p) => !skipped.has(p.placeId))
  const dates = [...new Set(picks.map((p) => p.date))]
  const fixed = plan.allItems.filter((i) => i.type !== 'stay' && i.type !== 'note').length
  const toggle = (id: string) => setSkipped((s) => new Set(s.has(id) ? [...s].filter((x) => x !== id) : [...s, id]))
  const add = () => {
    plan.addPlans(chosen.flatMap(({ placeId, date, time }) => {
      const place = plan.placeMap.get(placeId)
      return place ? [{ name: place.name, fields: blankItem({ date, time, place }, plan.allItems) }] : []
    }))
    onClose()
  }

  return (
    <Sheet title="Arrange" closeLabel="Cancel" onClose={onClose}>
      <p className="pb-2 text-muted">
        {places.length} {places.length === 1 ? 'place' : 'places'} without a day{fixed > 0 && ` · ${fixed} ${fixed === 1 ? 'plan stays' : 'plans stay'} where ${fixed === 1 ? 'it is' : 'they are'}`}
      </p>
      {dates.map((date) => (
        <section key={date} className="border-t border-line pt-2 pb-1">
          <h3 className="font-serif text-lg leading-tight">{formatDay(date)}</h3>
          <ul aria-label={formatDay(date)}>
            {picks.filter((p) => p.date === date).map(({ placeId, time, reason }) => {
              const place = plan.placeMap.get(placeId)
              if (!place) return null
              const out = skipped.has(placeId)
              return (
                <li key={placeId}>
                  <label className="flex min-h-12 cursor-pointer items-center gap-3 py-1.5">
                    <span data-cat={kindOf(place.category)} className="kind"><KindIcon kind={place.category} className="size-4.5" /></span>
                    <span className={`min-w-0 flex-1 leading-snug ${out ? 'opacity-45' : ''}`}>
                      <span className="block break-words"><span className="font-semibold">{time && `${formatTime(time)} · `}</span>{place.name}</span>
                      <span className="sr-only">{kindNames[place.category]}</span>
                      {reason && <span className="block text-sm break-words text-muted">{reason}</span>}
                    </span>
                    <input type="checkbox" className="size-5 shrink-0 accent-accent" checked={!out} onChange={() => toggle(placeId)} />
                  </label>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
      {left.length > 0 && (
        <p className="border-t border-line py-3 text-muted">No room found for {left.map((p) => p.name).join(', ')}.</p>
      )}
      <div className="sticky bottom-0 -mx-5 flex flex-col gap-2 border-t border-line bg-surface px-5 pt-3 pb-1">
        <button className="btn btn-primary" disabled={plan.offline || chosen.length === 0} onClick={add}>
          {chosen.length ? `Add ${chosen.length} to the calendar` : 'Nothing to add'}
        </button>
        <button
          className="btn btn-quiet"
          onClick={() => {
            plan.setTab('assistant')
            onClose()
          }}
        >
          Ask the assistant instead
        </button>
      </div>
    </Sheet>
  )
}
