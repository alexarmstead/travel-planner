import { useEffect, useRef } from 'react'
import type { PlaceFinder } from '../../hooks/usePlaceFinder'
import type { Planner } from '../../hooks/usePlanner'
import type { Result } from '../../lib/results'
import { finishTyping } from '../Fields'
import { GoogleMapsLink } from './GoogleMapsLink'

/** Takes the plan's place while searching, so the map stays in view. */
export function SearchResults({ plan, finder }: { plan: Planner; finder: PlaceFinder }) {
  const { results, message, pinName, picked } = finder
  const list = useRef<HTMLUListElement>(null)
  useEffect(() => {
    list.current?.querySelector('[data-selected]')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [picked])

  const done = () => {
    finishTyping()
    finder.close()
  }
  const idOf = ({ savedId, place }: Result) => savedId ?? plan.savePlace(place)
  const save = (result: Result) => {
    plan.selectPlace(idOf(result), 'list')
    done()
  }
  // Nothing is saved, and the results stay, until a day is chosen.
  const addToDay = ({ place, savedId = '' }: Result) => {
    finishTyping()
    plan.schedule({ ...place, id: savedId }, { ...finder.when, onAdd: finder.close })
  }

  return (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-2 pb-6">
      <ul ref={list} aria-label="Results" className="divide-y divide-line rounded-xl bg-surface">
        {results.map((result) => {
          const { letter, place, savedId } = result
          return (
            <li key={letter} className="rounded-xl px-3 pt-1 data-selected:outline-2 data-selected:outline-ink" data-selected={picked === letter || undefined}>
              <button
                className="flex min-h-12 w-full items-center gap-3 py-1 text-left"
                onClick={() => {
                  finishTyping()
                  finder.pick(letter)
                }}
              >
                <span className="letter" data-cat={place.category}>{letter}</span>
                <span className="min-w-0">
                  <span className="block break-words">{place.name}</span>
                  {place.address && <span className="block text-sm break-words text-muted">{place.address}</span>}
                </span>
              </button>
              <div className="-mx-1 flex flex-wrap">
                {savedId ? <span className="flex min-h-11 items-center px-3 text-muted">Saved</span> : <button className="btn btn-quiet px-3" onClick={() => save(result)}>Save</button>}
                <button className="btn btn-quiet px-3" onClick={() => addToDay(result)}>Add to day</button>
                <GoogleMapsLink place={place} short />
              </div>
            </li>
          )
        })}
      </ul>
      {message && <p role="status" className="py-3 text-muted">{message}</p>}
      {message && pinName !== undefined && (
        <button
          className="btn btn-quiet -ml-4"
          onClick={() => {
            plan.setPlacing(pinName)
            done()
          }}
        >
          Place a pin on the map
        </button>
      )}
    </div>
  )
}
