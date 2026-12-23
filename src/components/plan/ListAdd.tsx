import { useEffect, useState } from 'react'
import { searchPlaces } from '../../data/search'
import type { Planner } from '../../hooks/usePlanner'
import { findSaved } from '../../lib/photon'
import type { PlaceFields } from '../../lib/types'
import { PlaceLine } from './PlaceLine'

interface Row {
  line: string
  /** Undefined while searching, null when nothing was found. */
  place?: PlaceFields | null
}

/**
 * A pasted list of places, one to a line. Each is looked up near the trip; the ticked ones are saved without a day,
 * ready to be dragged onto the calendar or arranged all at once.
 */
export function ListAdd({ plan, lines, onDone }: { plan: Planner; lines: string[]; onDone: () => void }) {
  const [rows, setRows] = useState<Row[]>(() => lines.map((line) => ({ line })))
  const [off, setOff] = useState<Set<string>>(new Set())
  useEffect(() => {
    const abort = new AbortController()
    const near = plan.near
    // A list still being typed is not looked up at every letter.
    const timer = setTimeout(async () => {
      // One at a time: the search is a free service, and a list is no hurry.
      for (const line of lines) {
        const place = await searchPlaces(line, near, abort.signal).then((found) => found[0] ?? null, () => null)
        if (abort.signal.aborted) return
        setRows((now) => now.map((r) => (r.line === line ? { ...r, place } : r)))
      }
    }, 500)
    return () => {
      clearTimeout(timer)
      abort.abort()
    }
    // The list is fixed for as long as this is shown.
  }, [])

  const searching = rows.some((r) => r.place === undefined)
  const wanted = rows.filter((r) => r.place && !off.has(r.line))
  const toggle = (line: string) => setOff((s) => new Set(s.has(line) ? [...s].filter((x) => x !== line) : [...s, line]))
  const save = (arrange: boolean) => {
    // Two lines can name the same place, which is saved once.
    const spots = [...new Map(wanted.map(({ place }) => [`${place!.name.toLowerCase()} ${place!.lat.toFixed(3)} ${place!.lng.toFixed(3)}`, place!])).values()]
    const fresh = spots.filter((place) => !findSaved(plan.places, place)).map((place) => plan.savePlace(place))
    onDone()
    if (fresh.length) plan.onDone(`${fresh.length} ${fresh.length === 1 ? 'place' : 'places'} saved`, () => plan.unsavePlaces(fresh))
    if (arrange) plan.setSheet({ kind: 'arrange' })
    else plan.setTab('places')
  }

  return (
    <>
      <ul aria-label="Places in the list" className="divide-y divide-line">
        {rows.map(({ line, place }) => (
          <li key={line}>
            {place ? (
              <label className="flex min-h-14 cursor-pointer items-center gap-3 py-2">
                <PlaceLine place={place} />
                {findSaved(plan.places, place) && <span className="shrink-0 text-sm text-muted">Saved</span>}
                <input type="checkbox" className="size-5 shrink-0 accent-accent" checked={!off.has(line)} onChange={() => toggle(line)} />
              </label>
            ) : (
              <p className="flex min-h-14 items-center gap-3 py-2 text-muted">
                <span className="min-w-0 flex-1 break-words">{line}</span>
                <span className="shrink-0 text-sm">{place === null ? 'Not found' : 'Searching…'}</span>
              </p>
            )}
          </li>
        ))}
      </ul>
      <div className="mt-2 flex flex-col gap-2">
        <button className="btn btn-primary" disabled={plan.offline || searching || wanted.length === 0} onClick={() => save(true)}>
          {searching ? 'Searching…' : `Save ${wanted.length} and arrange`}
        </button>
        <button className="btn btn-quiet" disabled={plan.offline || searching || wanted.length === 0} onClick={() => save(false)}>Save without days</button>
      </div>
    </>
  )
}
