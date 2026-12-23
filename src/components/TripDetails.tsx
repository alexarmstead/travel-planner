import type { ReactNode } from 'react'
import { isViewer, updateTrip, type Trip, type TripFields } from '../data/trips'
import { moveStart } from '../lib/dates'
import { parseNames } from '../lib/people'
import { DateField, TextField } from './Fields'
import { Members } from './Members'
import { Sheet } from './Sheet'

interface Props {
  /** Which plans to show, chosen here instead of on the plan. */
  show?: ReactNode
  /** Where the trip starts and ends. */
  home?: ReactNode
  trip: Trip
  email: string
  offline: boolean
  onClose: () => void
  onDelete: () => void
  onError: (error: unknown) => void
}

export function TripDetails({ show, home, trip, email, offline: disconnected, onClose, onDelete, onError }: Props) {
  // Someone who may only look reads these, and changes none.
  const viewer = isViewer(trip, email)
  const offline = disconnected || viewer
  const save = (changes: Partial<TripFields>) => updateTrip(trip.id, changes).catch(onError)
  return (
    <Sheet title="Trip details" closeLabel="Done" onClose={onClose}>
      <div className="space-y-4">
        {show}
        <TextField label="Name" value={trip.name} disabled={offline} onSave={(name) => save({ name })} />
        <div className="grid grid-cols-2 gap-3">
          <DateField
            label="Start"
            value={trip.startDate}
            disabled={offline}
            onSave={(start) => save(moveStart(trip.startDate, trip.endDate, start))}
          />
          <DateField
            label="End"
            value={trip.endDate}
            min={trip.startDate}
            disabled={offline}
            onSave={(endDate) => save({ endDate })}
          />
        </div>
        {home}
        <TextField
          label="Travelers (separate with commas)"
          value={trip.travelerNames.join(', ')}
          disabled={offline}
          onSave={(text) => save({ travelerNames: parseNames(text) })}
        />
        <TextField label="Notes" multiline value={trip.notes} disabled={offline} onSave={(notes) => save({ notes })} />
        {viewer ? <p className="text-muted">Shared by {trip.ownerEmail} · view only</p> : <Members trip={trip} email={email} offline={offline} onError={onError} />}
        {trip.ownerEmail === email && (
          <button className="btn -ml-4 text-danger" disabled={offline} onClick={onDelete}>
            Delete trip
          </button>
        )}
      </div>
    </Sheet>
  )
}
