import { useState } from 'react'
import type { Planner } from '../../hooks/usePlanner'
import { useSearch } from '../../hooks/useSearch'
import { findSaved } from '../../lib/photon'
import type { Place, PlaceFields } from '../../lib/types'
import { Icon } from '../Icons'
import { Labeled } from '../Fields'
import { GoogleMapsLink } from './GoogleMapsLink'
import { PinToAddress, usePinToAddress } from './PinToAddress'

interface Props {
  plan: Planner
  label: string
  placeId: string
  /** Flights start and end far from the rest of the trip. */
  anywhere?: boolean
  onPick: (place: Place | undefined) => void
}

/** Picks a saved place, or finds a new one and saves it. */
export function PlaceField({ plan, label, placeId, anywhere, onPick }: Props) {
  const [text, setText] = useState<string>()
  // Just-saved places take a moment to arrive, so the picked name is kept here too.
  const [picked, setPicked] = useState<Place>()
  const place = plan.placeMap.get(placeId) ?? (picked?.id === placeId ? picked : undefined)
  const { found, message } = useSearch(text ?? '', () => (anywhere ? undefined : plan.near))
  const { pin, find } = usePinToAddress(place ? (address) => plan.moveToAddress(place, address) : undefined)
  const words = text?.trim().toLowerCase() ?? ''
  const saved = words ? plan.places.filter((p) => p.name.toLowerCase().includes(words)).slice(0, 5) : []
  const options: (PlaceFields & { id?: string })[] = [...saved, ...found.filter((f) => !saved.some((s) => findSaved([s], f)))]

  const pick = (option: PlaceFields & { id?: string }) => {
    const next = { ...option, id: option.id ?? plan.savePlace(option) }
    setPicked(next)
    setText(undefined)
    onPick(next)
  }

  return (
    <div>
      <div className="flex items-end gap-1">
        <div className="min-w-0 flex-1">
          <Labeled label={label}>
            <input
              type="text"
              className="field"
              autoComplete="off"
              autoCorrect="off"
              value={text ?? place?.name ?? ''}
              disabled={plan.offline}
              onChange={(e) => setText(e.target.value)}
            />
          </Labeled>
        </div>
        {(place || text) && !plan.offline && (
          <button
            type="button"
            className="btn btn-quiet w-11 px-0"
            aria-label={`Clear ${label.toLowerCase()}`}
            onClick={() => {
              setText(undefined)
              if (!text) onPick(undefined)
            }}
          >
            <Icon name="clear" />
          </button>
        )}
      </div>
      {place?.address && text === undefined && <p className="mt-1 text-sm text-muted select-text">{place.address}</p>}
      {place && text === undefined && <GoogleMapsLink place={place} />}
      {/* The address under the name may have been typed since the place was found; the pin has to be told. */}
      {place?.id && text === undefined && <PinToAddress address={place.address} disabled={plan.offline} pin={pin} find={find} />}
      {text && (options.length > 0 || message) && (
        <ul aria-label={`${label} results`} className="mt-1 divide-y divide-line rounded-lg border border-line">
          {options.map((option, i) => (
            <li key={option.id ?? i}>
              <button type="button" className="min-h-11 w-full px-3 py-1.5 text-left" onClick={() => pick(option)}>
                <span className="block break-words">{option.name}</span>
                {option.address && <span className="block text-sm break-words text-muted">{option.address}</span>}
              </button>
            </li>
          ))}
          {message && <li className="px-3 py-2 text-muted">{message}</li>}
        </ul>
      )}
    </div>
  )
}
