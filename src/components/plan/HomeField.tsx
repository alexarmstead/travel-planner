import { useState } from 'react'
import type { Planner } from '../../hooks/usePlanner'
import { useSearch } from '../../hooks/useSearch'
import type { HomeFields, PlaceFields } from '../../lib/types'
import { Icon } from '../Icons'
import { Labeled } from '../Fields'

const SAVED = 'home'
/** The home last set on this device, offered again for the next trip. */
function recall(): HomeFields | undefined {
  try {
    const home = JSON.parse(localStorage.getItem(SAVED) ?? 'null')
    return home && typeof home.lat === 'number' && typeof home.lng === 'number' && typeof home.address === 'string' ? home : undefined
  } catch {
    return undefined
  }
}
function remember(home: HomeFields) {
  try {
    localStorage.setItem(SAVED, JSON.stringify(home))
  } catch {
    // Private browsing keeps nothing, and the trip has it anyway.
  }
}

const LABEL = 'Home (start and end)'

/** Where the trip starts and ends, found by address. The first and last day then show the way from and back to it. */
export function HomeField({ plan }: { plan: Planner }) {
  const [text, setText] = useState<string>()
  const { found, message } = useSearch(text ?? '', () => undefined)
  const known = recall()
  const set = (home: HomeFields) => {
    plan.setHome(home)
    remember(home)
    setText(undefined)
  }
  const pick = ({ name, address, lat, lng }: PlaceFields) => set({ name: 'Home', lat, lng, address: [name, address].filter(Boolean).join(', ') })
  return (
    <div>
      <div className="flex items-end gap-1">
        <div className="min-w-0 flex-1">
          <Labeled label={LABEL}>
            <input
              type="text"
              className="field"
              autoComplete="off"
              autoCorrect="off"
              value={text ?? plan.home?.address ?? ''}
              disabled={plan.offline}
              onChange={(e) => setText(e.target.value)}
            />
          </Labeled>
        </div>
        {(plan.home || text) && !plan.offline && (
          <button
            type="button"
            className="btn btn-quiet w-11 px-0"
            aria-label="Clear home"
            onClick={() => {
              if (!text) plan.setHome(null)
              setText(undefined)
            }}
          >
            <Icon name="clear" />
          </button>
        )}
      </div>
      {!plan.home && known && text === undefined && !plan.offline && (
        <button type="button" className="btn -ml-4 max-w-full text-accent" onClick={() => set(known)}>
          <span className="truncate">Use {known.address}</span>
        </button>
      )}
      {text && (found.length > 0 || message) && (
        <ul aria-label="Home results" className="mt-1 divide-y divide-line rounded-lg border border-line">
          {found.map((option, i) => (
            <li key={i}>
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
