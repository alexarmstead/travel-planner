import { useState } from 'react'
import type { Trip } from '../data/trips'
import { dayNumber, formatMonth, formatRange, formatWeekday, todayIso, tripDays } from '../lib/dates'
import { TripDetails } from './TripDetails'

interface Props {
  trip: Trip
  email: string
  offline: boolean
  onDelete: (trip: Trip) => void
  onError: (error: unknown) => void
}

export function TripPage({ trip, onDelete, ...shared }: Props) {
  const [editing, setEditing] = useState(false)
  return (
    <main className="page [--page-max:60rem]">
      <nav className="-mx-4 flex justify-between">
        <a href="#/trips" className="btn btn-quiet">All trips</a>
        <button className="btn btn-quiet" onClick={() => setEditing(true)}>Details</button>
      </nav>
      {/* Two equal columns on wide screens, so the gap falls on the fold of an open iPhone Duo. */}
      <div className="mt-4 sm:grid sm:grid-cols-2 sm:gap-x-10">
        <header className="sm:sticky sm:top-4 sm:max-h-dvh sm:self-start sm:overflow-y-auto">
          <h1 className="font-serif text-4xl leading-tight break-words">{trip.name || 'Untitled trip'}</h1>
          <p className="mt-2 text-muted">{formatRange(trip.startDate, trip.endDate)}</p>
          {trip.travelerNames.length > 0 && <p className="text-muted">{trip.travelerNames.join(', ')}</p>}
          {trip.notes && <p className="mt-4 break-words whitespace-pre-wrap">{trip.notes}</p>}
        </header>
        <div className="mt-8 sm:mt-0">
          <Days start={trip.startDate} end={trip.endDate} />
        </div>
      </div>
      {editing && (
        <TripDetails trip={trip} {...shared} onClose={() => setEditing(false)} onDelete={() => onDelete(trip)} />
      )}
    </main>
  )
}

function Days({ start, end }: { start: string; end: string }) {
  const today = todayIso()
  const months = Map.groupBy(tripDays(start, end), (day) => day.slice(0, 7))
  return [...months].map(([key, days]) => (
    <section key={key} className="mt-8 first:mt-0">
      <h2 className="text-sm text-muted">{formatMonth(days[0])}</h2>
      <ol className="mt-2 divide-y divide-line border-y border-line">
        {days.map((day) => (
          <li key={day} data-day={day} className="flex min-h-14 items-baseline gap-4 py-3">
            <span className="w-10 text-right font-serif text-2xl tabular-nums">{dayNumber(day)}</span>
            <span>{formatWeekday(day)}</span>
            {day === today && <span className="font-medium text-accent">Today</span>}
          </li>
        ))}
      </ol>
    </section>
  ))
}
