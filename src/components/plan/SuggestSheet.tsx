import { useEffect, useMemo, useState } from 'react'
import type { Planner } from '../../hooks/usePlanner'
import { askSuggestion } from '../../data/worker'
import { formatDay } from '../../lib/dates'
import { kindNames } from '../../lib/kinds'
import { candidates, dayInfos, fallbackPicks, readPicks, suggestRequest, type Pick } from '../../lib/suggest'
import { formatTime } from '../../lib/times'
import { Sheet } from '../Sheet'

/** Proposes days and times for saved places. Nothing is added until it is asked for. */
export function SuggestSheet({ plan, onClose }: { plan: Planner; onClose: () => void }) {
  // Fixed when the sheet opens, so adding plans elsewhere does not reshuffle the proposal.
  const { days, places } = useMemo(() => ({
    days: dayInfos(plan.allItems, plan.day ? [plan.day] : plan.days, plan.placeMap, plan.titleOf),
    places: candidates(plan.places, plan.allItems),
  }), [])
  const [picks, setPicks] = useState<Pick[]>()
  const [plain, setPlain] = useState(false)
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(new Set())

  useEffect(() => {
    if (!places.length) return setPicks([])
    let open = true
    askSuggestion(suggestRequest(days, places))
      .then((raw) => readPicks(raw, days, places))
      .then((found) => (found.length ? found : Promise.reject()))
      .catch(() => {
        setPlain(true)
        return fallbackPicks(days, places)
      })
      .then((found) => open && setPicks(found))
    return () => void (open = false)
  }, [])

  const chosen = picks?.filter((p) => !skipped.has(p.placeId)) ?? []
  const toggle = (id: string) => setSkipped((old) => new Set(old.has(id) ? [...old].filter((x) => x !== id) : [...old, id]))
  const add = () => {
    for (const pick of chosen) plan.dropPlace(plan.placeMap.get(pick.placeId)!, pick.date, pick.time)
    onClose()
  }
  const dates = [...new Set(picks?.map((p) => p.date))]

  return (
    <Sheet title="Suggested plan" closeLabel="Cancel" onClose={onClose}>
      {!picks && <p role="status" className="py-6 text-muted">Thinking…</p>}
      {picks && places.length === 0 && <p className="py-6 text-muted">Save some places first.</p>}
      {picks && places.length > 0 && picks.length === 0 && <p className="py-6 text-muted">No day suits these places.</p>}
      {plain && picks && picks.length > 0 && <p className="pb-2 text-sm text-muted">The assistant is not answering, so this goes by distance and kind only.</p>}
      {dates.map((date) => (
        <section key={date} className="pt-2">
          <h3 className="font-serif text-lg">{formatDay(date)}</h3>
          <ul aria-label={formatDay(date)} className="divide-y divide-line">
            {picks!.filter((p) => p.date === date).map((pick) => {
              const place = plan.placeMap.get(pick.placeId)
              return place && (
                <li key={pick.placeId}>
                  <label className="flex min-h-12 items-center gap-3 py-1.5">
                    <input type="checkbox" className="size-5 shrink-0 accent-accent" checked={!skipped.has(pick.placeId)} onChange={() => toggle(pick.placeId)} />
                    <span className="min-w-0 flex-1">
                      <span className="block break-words">{[pick.time && formatTime(pick.time), place.name].filter(Boolean).join(' · ')}</span>
                      <span className="block text-sm break-words text-muted">{[kindNames[place.category], pick.reason].filter(Boolean).join(' · ')}</span>
                    </span>
                  </label>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
      {picks && picks.length > 0 && (
        <button className="btn btn-primary mt-4 w-full" disabled={plan.offline || chosen.length === 0} onClick={add}>
          Add {chosen.length} to plan
        </button>
      )}
    </Sheet>
  )
}
