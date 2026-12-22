import { useState, type RefObject } from 'react'
import type { Planner } from '../../hooks/usePlanner'
import { useSearch } from '../../hooks/useSearch'
import type { Near } from '../../lib/near'
import { findSaved } from '../../lib/photon'
import type { Place, PlaceFields } from '../../lib/types'
import { Icon } from '../Icons'

interface Props {
  plan: Planner
  near: () => Near | undefined
  input: RefObject<HTMLInputElement | null>
}

export function SearchBox({ plan, near, input }: Props) {
  const [text, setText] = useState('')
  const { found, busy, message, pinName } = useSearch(plan.offline ? '' : text, near)
  const words = text.trim().toLowerCase()
  const saved = words ? plan.places.filter((p) => p.name.toLowerCase().includes(words)).slice(0, 4) : []
  const fresh = found.filter((f) => !saved.some((s) => findSaved([s], f)))

  const close = () => {
    setText('')
    input.current?.blur()
  }
  const show = (id: string) => {
    plan.selectPlace(id, 'list')
    close()
  }
  const addToDay = (place: Place) => {
    plan.newItem({ place })
    close()
  }

  return (
    <div className="relative min-w-0 flex-1">
      <div className="flex h-11 items-center rounded-full border border-line bg-surface pl-3 focus-within:border-accent">
        <Icon name="search" />
        <input
          ref={input}
          type="search"
          className="h-full min-w-0 flex-1 appearance-none bg-transparent px-2 text-base outline-none [&::-webkit-search-cancel-button]:hidden"
          placeholder="Search or paste a link"
          aria-label="Search places"
          autoComplete="off"
          autoCorrect="off"
          enterKeyHint="search"
          value={text}
          disabled={plan.offline}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Escape' && close()}
        />
        {text && <button className="grid size-11 place-items-center" aria-label="Clear search" onClick={close}><Icon name="clear" /></button>}
      </div>
      {(saved.length > 0 || fresh.length > 0 || message) && (
        <div className="results absolute top-full mt-2 w-full overflow-y-auto rounded-xl border border-line bg-surface shadow-lg">
          <ul aria-label="Results" aria-busy={busy} className="divide-y divide-line">
            {saved.map((place) => (
              <Result key={place.id} place={place} onAdd={() => addToDay(place)} onShow={() => show(place.id)} />
            ))}
            {fresh.map((place, i) => (
              <Result
                key={i}
                place={place}
                onSave={() => show(plan.savePlace(place))}
                onAdd={() => addToDay({ ...place, id: plan.savePlace(place) })}
              />
            ))}
          </ul>
          {message && (
            <div className="p-3">
              <p role="status" className="text-muted">{message}</p>
              {pinName !== undefined && (
                <button
                  className="btn btn-quiet -ml-3"
                  onClick={() => {
                    plan.setPlacing(pinName)
                    close()
                  }}
                >
                  Place a pin on the map
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function Result({ place, onSave, onAdd, onShow }: {
  place: PlaceFields
  onSave?: () => void
  onAdd: () => void
  onShow?: () => void
}) {
  const label = (
    <>
      <span className="block break-words">{place.name}</span>
      {place.address && <span className="block text-sm break-words text-muted">{place.address}</span>}
    </>
  )
  return (
    <li className="px-3 py-2">
      {onShow ? <button className="block min-h-11 w-full text-left" onClick={onShow}>{label}</button> : label}
      <div className="-mx-3 flex">
        {onSave && <button className="btn btn-quiet px-3" onClick={onSave}>Save</button>}
        <button className="btn btn-quiet px-3" onClick={onAdd}>Add to day</button>
      </div>
    </li>
  )
}
