import { useState } from 'react'
import { signOutAndClear } from '../data/session'
import type { Trip } from '../data/trips'
import { tripHref } from '../hooks/useRoute'
import { countdown } from '../lib/next'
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
      {upcoming[0] && <NextTrip trip={upcoming[0]} today={today} />}
      <Rows trips={upcoming.slice(1)} />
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

/** The trip coming up, or under way. */
function NextTrip({ trip, today }: { trip: Trip; today: string }) {
  return (
    <a href={tripHref(trip.id)} className="mt-3 flex min-h-44 flex-col justify-end rounded-2xl bg-accent p-5 text-on-accent">
      <span className="font-serif text-4xl leading-tight break-words">{trip.name || 'Untitled trip'}</span>
      <span className="mt-1 flex flex-wrap justify-between gap-x-4 opacity-85">
        <span>{formatRange(trip.startDate, trip.endDate)}</span>
        <span>{countdown(trip.startDate, trip.endDate, today)}</span>
      </span>
    </a>
  )
}

function Rows({ trips }: { trips: Trip[] }) {
  if (trips.length === 0) return null
  return (
    <ul className="mt-3 divide-y divide-line">
      {trips.map((trip) => (
        <li key={trip.id}>
          <a href={tripHref(trip.id)} className="block py-4">
            <span className="block font-serif text-xl break-words">{trip.name || 'Untitled trip'}</span>
            <span className="text-muted">{formatRange(trip.startDate, trip.endDate)}</span>
          </a>
        </li>
      ))}
    </ul>
  )
}
