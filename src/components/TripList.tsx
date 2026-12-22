import { useState } from 'react'
import { signOutAndClear } from '../data/session'
import type { Trip } from '../data/trips'
import { tripHref } from '../hooks/useRoute'
import { formatRange, todayIso } from '../lib/dates'
import { NewTrip } from './NewTrip'
import { ShortcutSetup } from './ShortcutSetup'

interface Props {
  trips: Trip[]
  email: string
  offline: boolean
}

export function TripList({ trips, email, offline }: Props) {
  const [adding, setAdding] = useState(false)
  const [settingUp, setSettingUp] = useState(false)
  const today = todayIso()
  const upcoming = trips.filter((t) => t.endDate >= today)
  const past = trips.filter((t) => t.endDate < today).reverse()

  return (
    <main className="page">
      <header className="flex items-center justify-between py-2">
        <h1 className="font-serif text-4xl">Trips</h1>
        <button className="btn btn-primary" disabled={offline} onClick={() => setAdding(true)}>
          New trip
        </button>
      </header>
      {trips.length === 0 && <p className="py-10 text-muted">No trips yet.</p>}
      <Rows trips={upcoming} />
      {past.length > 0 && <h2 className="mt-8 text-sm text-muted">Past</h2>}
      <Rows trips={past} />
      <footer className="mt-12 text-sm text-muted">
        <span className="break-all">{email}</span>
        <button className="btn btn-quiet -ml-4 flex" disabled={offline} onClick={() => setSettingUp(true)}>
          Save to Trips shortcut
        </button>
        <button className="btn btn-quiet -ml-4 flex" disabled={offline} onClick={signOutAndClear}>
          Sign out
        </button>
      </footer>
      {settingUp && <ShortcutSetup onClose={() => setSettingUp(false)} />}
      {adding && <NewTrip onClose={() => setAdding(false)} />}
    </main>
  )
}

function Rows({ trips }: { trips: Trip[] }) {
  if (trips.length === 0) return null
  return (
    <ul className="mt-3 divide-y divide-line overflow-hidden rounded-xl bg-surface">
      {trips.map((trip) => (
        <li key={trip.id}>
          <a href={tripHref(trip.id)} className="block px-4 py-4 hover:bg-line/30">
            <span className="block font-serif text-xl break-words">{trip.name || 'Untitled trip'}</span>
            <span className="text-muted">{formatRange(trip.startDate, trip.endDate)}</span>
          </a>
        </li>
      ))}
    </ul>
  )
}
