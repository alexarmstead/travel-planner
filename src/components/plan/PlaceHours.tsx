import { useState } from 'react'
import type { Planner } from '../../hooks/usePlanner'
import { loadHours } from '../../hooks/useHours'
import { knowsHours, type Hours } from '../../lib/hours'
import type { Place } from '../../lib/types'

/** Google asks that its name stays as written beside anything it supplies. */
export const FromGoogle = () => <p className="text-sm text-muted">Hours from <span translate="no">Google Maps</span></p>

/** A place's opening hours, looked up when asked for. */
export function PlaceHours({ plan, place }: { plan: Planner; place: Place }) {
  const [hours, setHours] = useState<Hours | 'none' | 'busy'>()
  const load = () => {
    setHours('busy')
    loadHours([place], (id, googleId) => plan.updatePlace(id, { googleId }))
      .then((found) => setHours(found.get(place.id) ?? 'none'), () => setHours('none'))
  }
  if (!hours || hours === 'busy') {
    return <button className="btn btn-quiet -ml-4" disabled={plan.offline || hours === 'busy'} onClick={load}>Show opening hours</button>
  }
  if (hours === 'none' || !knowsHours(hours)) return <p className="text-muted">No opening hours found.</p>
  return (
    <section aria-label="Opening hours">
      {hours.closedForGood ? <p className="text-danger">Permanently closed</p> : <ul className="text-sm">{hours.text.map((line) => <li key={line}>{line}</li>)}</ul>}
      <FromGoogle />
    </section>
  )
}
