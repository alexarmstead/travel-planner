import { useRef, useState } from 'react'
import type { Planner } from '../../hooks/usePlanner'
import type { PlaceFields } from '../../lib/types'
import { finishTyping, TextField } from '../Fields'
import { Sheet } from '../Sheet'
import { PlaceForm } from './PlaceForm'

export { PlacePage as EditPlace } from '../place/PlacePage'

export function NewPlace({ plan, start, onClose }: { plan: Planner; start: PlaceFields; onClose: () => void }) {
  const [draft, setDraft] = useState(start)
  const latest = useRef(draft)
  const save = (changes: Partial<PlaceFields>) => {
    latest.current = { ...latest.current, ...changes }
    setDraft(latest.current)
  }
  return (
    <Sheet title="New place" closeLabel="Cancel" onClose={onClose}>
      <div className="space-y-4">
        <PlaceForm place={draft} offline={plan.offline} save={save} />
        <TextField label="Notes" multiline rows={2} value={draft.notes} disabled={plan.offline} onSave={(notes) => save({ notes })} />
      </div>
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
