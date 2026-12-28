import { useEffect, useState } from 'react'
import { link } from '../data/records'
import type { Trip } from '../data/trips'
import { joinUrl } from '../hooks/useRoute'
import { newCode } from '../lib/people'

interface Props {
  trip: Trip
  /** Empty when the trip has no link, undefined while that is not known. */
  code?: string
  offline: boolean
  onError: (error: unknown) => void
}

/** One link anyone with a Google account can open to see the trip. Turning it off or replacing it stops the old one. */
export function ShareLink({ trip, code, offline, onError }: Props) {
  const [copied, setCopied] = useState(false)
  useEffect(() => setCopied(false), [code])
  const disabled = offline || code === undefined
  const make = () => link.put(trip.id, 'view', { code: newCode() }).catch(onError)
  const url = code ? joinUrl(trip.id, code) : ''
  return (
    <div>
      <label className="flex min-h-11 items-center gap-3">
        <input
          type="checkbox"
          className="size-5 shrink-0 accent-accent"
          checked={Boolean(code)}
          disabled={disabled}
          onChange={(e) => (e.target.checked ? make() : link.remove(trip.id, 'view').catch(onError))}
        />
        View-only link (Google sign-in)
      </label>
      {url && (
        <>
          <input className="field" aria-label="Trip link" readOnly value={url} onFocus={(e) => e.target.select()} />
          <div className="-ml-4 flex flex-wrap">
            <button className="btn btn-quiet" onClick={() => navigator.clipboard.writeText(url).then(() => setCopied(true), () => undefined)}>
              {copied ? 'Copied' : 'Copy'}
            </button>
            {typeof navigator.share === 'function' && (
              <button className="btn btn-quiet" onClick={() => void navigator.share({ title: trip.name || 'Trip', url }).catch(() => undefined)}>Send link</button>
            )}
            <button className="btn btn-quiet" disabled={disabled} onClick={make}>Replace link</button>
          </div>
        </>
      )}
    </div>
  )
}
