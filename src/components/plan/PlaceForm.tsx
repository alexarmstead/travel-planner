import { groupOrder, kindNames, kindOf } from '../../lib/kinds'
import type { PlaceFields } from '../../lib/types'
import { SelectField, TextField } from '../Fields'

interface Props {
  place: PlaceFields
  offline: boolean
  save: (changes: Partial<PlaceFields>) => void
}

/** What a place is and where, as fields. */
export function PlaceForm({ place, offline, save }: Props) {
  return (
    <div className="space-y-4">
      <TextField label="Name" value={place.name} disabled={offline} onSave={(name) => save({ name })} />
      <SelectField label="Category" value={kindOf(place.category)} options={groupOrder.map((c) => [c, kindNames[c]])} disabled={offline} onSave={(category) => save({ category })} />
      <TextField label="Address" value={place.address} disabled={offline} onSave={(address) => save({ address })} />
      <TextField label="Link" value={place.url} disabled={offline} onSave={(url) => save({ url })} />
    </div>
  )
}
