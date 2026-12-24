import { groupOrder, kindNames, kindOf } from '../../lib/kinds'
import type { PlaceFields } from '../../lib/types'
import { SelectField, TextField } from '../Fields'
import { PinToAddress, usePinToAddress, type Located } from './PinToAddress'

interface Props {
  place: PlaceFields
  offline: boolean
  save: (changes: Partial<PlaceFields>) => void
  /** For a saved place: moves its pin to a newly typed address, and says whether the map knew it. */
  locate?: (address: string) => Promise<Located>
}

/** What a place is and where, as fields. */
export function PlaceForm({ place, offline, save, locate }: Props) {
  const { pin, find } = usePinToAddress(locate)
  const saveAddress = (address: string) => {
    save({ address })
    find(address)
  }
  return (
    <div className="space-y-4">
      <TextField label="Name" value={place.name} disabled={offline} onSave={(name) => save({ name })} />
      <SelectField label="Category" value={kindOf(place.category)} options={groupOrder.map((c) => [c, kindNames[c]])} disabled={offline} onSave={(category) => save({ category })} />
      <div>
        <TextField label="Address" value={place.address} disabled={offline} onSave={saveAddress} />
        {locate && <PinToAddress address={place.address} disabled={offline} pin={pin} find={find} />}
      </div>
      <TextField label="Link" value={place.url} disabled={offline} onSave={(url) => save({ url })} />
    </div>
  )
}
