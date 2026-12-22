import { useRef, useState } from 'react'
import type { Planner } from '../../hooks/usePlanner'
import { findMapsLink } from '../../lib/mapsLink'
import { categories, type Category, type Place, type PlaceFields } from '../../lib/types'
import { finishTyping, SelectField, TextField } from '../Fields'
import { Sheet } from '../Sheet'
import { GoogleMapsLink } from './GoogleMapsLink'

const names: Record<Category, string> = {
  stay: 'Stay', food: 'Food', sight: 'Sight', activity: 'Activity', transport: 'Transport', other: 'Other',
}

interface FormProps {
  place: PlaceFields
  offline: boolean
  save: (changes: Partial<PlaceFields>) => void
}

function PlaceForm({ place, offline, save }: FormProps) {
  return (
    <div className="space-y-4">
      <TextField label="Name" value={place.name} disabled={offline} onSave={(name) => save({ name })} />
      <SelectField label="Category" value={place.category} options={categories.map((c) => [c, names[c]])} disabled={offline} onSave={(category) => save({ category })} />
      <TextField label="Address" value={place.address} disabled={offline} onSave={(address) => save({ address })} />
      <TextField label="Link" value={place.url} disabled={offline} onSave={(url) => save({ url })} />
      {/^https?:\/\//i.test(place.url) && !findMapsLink(place.url) && (
        <a className="btn btn-quiet -my-2 -ml-4" href={place.url} target="_blank" rel="noreferrer">Open link</a>
      )}
      <TextField label="Notes" multiline value={place.notes} disabled={offline} onSave={(notes) => save({ notes })} />
    </div>
  )
}

export function EditPlace({ plan, place, onClose }: { plan: Planner; place: Place; onClose: () => void }) {
  return (
    <Sheet title={place.name || 'Place'} closeLabel="Done" onClose={onClose}>
      <GoogleMapsLink place={place} className="-ml-3" />
      <PlaceForm place={place} offline={plan.offline} save={(changes) => plan.updatePlace(place.id, changes)} />
      <button className="btn btn-primary mt-4 w-full" disabled={plan.offline} onClick={() => plan.newItem({ place })}>Add to day</button>
      <button
        className="btn mt-2 -ml-4 text-danger"
        disabled={plan.offline}
        onClick={() => {
          onClose()
          plan.removePlace(place)
        }}
      >
        Delete
      </button>
    </Sheet>
  )
}

export function NewPlace({ plan, start, onClose }: { plan: Planner; start: PlaceFields; onClose: () => void }) {
  const [draft, setDraft] = useState(start)
  const latest = useRef(draft)
  const save = (changes: Partial<PlaceFields>) => {
    latest.current = { ...latest.current, ...changes }
    setDraft(latest.current)
  }
  return (
    <Sheet title="New place" closeLabel="Cancel" onClose={onClose}>
      <PlaceForm place={draft} offline={plan.offline} save={save} />
      <button
        className="btn btn-primary mt-4 w-full"
        disabled={plan.offline}
        onClick={() => {
          finishTyping()
          const { name } = latest.current
          plan.selectPlace(plan.savePlace({ ...latest.current, name: name.trim() || 'Pinned place' }), 'list')
          onClose()
        }}
      >
        Save
      </button>
    </Sheet>
  )
}
