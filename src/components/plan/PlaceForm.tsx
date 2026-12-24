import { useState } from 'react'
import { groupOrder, kindNames, kindOf } from '../../lib/kinds'
import type { PlaceFields } from '../../lib/types'
import { SelectField, TextField } from '../Fields'

interface Props {
  place: PlaceFields
  offline: boolean
  save: (changes: Partial<PlaceFields>) => void
  /** For a saved place: moves its pin to a newly typed address, and says whether the map knew it. */
  locate?: (address: string) => Promise<'moved' | 'same' | 'none'>
}

const found = { looking: 'Finding the address…', moved: 'Pin moved to this address', same: 'The pin is there already', none: 'Address not found on the map. The pin has not moved.' }

/** What a place is and where, as fields. */
export function PlaceForm({ place, offline, save, locate }: Props) {
  const [pin, setPin] = useState<keyof typeof found | ''>('')
  const find = (address: string) => {
    if (!locate) return
    setPin('looking')
    locate(address).then(setPin, () => setPin('none'))
  }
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
        {locate && place.address.trim() && (
          <div className="flex flex-wrap items-center gap-x-3">
            <button type="button" className="btn btn-quiet -ml-4" disabled={offline || pin === 'looking'} onClick={() => find(place.address)}>Move pin to this address</button>
            <p role="status" className={`text-sm ${pin === 'none' ? 'text-danger' : 'text-muted'}`}>{pin && found[pin]}</p>
          </div>
        )}
      </div>
      <TextField label="Link" value={place.url} disabled={offline} onSave={(url) => save({ url })} />
    </div>
  )
}
