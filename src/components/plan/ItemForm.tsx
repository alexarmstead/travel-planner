import type { ReactNode } from 'react'
import type { Planner } from '../../hooks/usePlanner'
import { changePlace, changeType } from '../../lib/draft'
import { hasTwoPlaces, takesReservation, typeNames } from '../../lib/items'
import { itemTypes, type ItemFields, type ItemType } from '../../lib/types'
import { formatLength, lengthMinutes } from '../../lib/zones'
import { SelectField, TextField } from '../Fields'
import { PlaceField } from './PlaceField'
import { StatusButton } from './StatusButton'
import { WhenFields } from './WhenFields'

interface Props {
  plan: Planner
  item: ItemFields
  save: (changes: Partial<ItemFields>) => void
  /** The price fields, which work on a record of their own. */
  children: ReactNode
}
type TextKey = 'flightNumber' | 'provider' | 'confirmation' | 'roomType' | 'inclusions'

const extras: Record<ItemType, [TextKey, string][]> = {
  flight: [['flightNumber', 'Flight number'], ['provider', 'Airline'], ['confirmation', 'Confirmation']],
  stay: [['roomType', 'Room'], ['inclusions', 'Included'], ['provider', 'Booked with'], ['confirmation', 'Confirmation']],
  transfer: [['provider', 'Company'], ['confirmation', 'Confirmation']],
  activity: [['provider', 'Company'], ['inclusions', 'Included'], ['confirmation', 'Confirmation']],
  winery: [['confirmation', 'Confirmation']],
  food: [['confirmation', 'Confirmation']],
  cocktails: [['confirmation', 'Confirmation']],
  note: [],
}
const ends: Partial<Record<ItemType, [string, string]>> = {
  flight: ['Departure', 'Arrival'],
  transfer: ['Departure', 'Arrival'],
  stay: ['Check-in', 'Check-out'],
}

export function ItemForm({ plan, item, save, children }: Props) {
  const { offline } = plan
  const [startLabel, endLabel] = ends[item.type] ?? ['Start', 'End']
  const twoPlaces = hasTwoPlaces(item.type)
  const length = item.type === 'stay' ? null : lengthMinutes(item.start, item.end)
  return (
    <div className="space-y-4">
      <TextField label="Title" value={item.title} disabled={offline} onSave={(title) => save({ title })} />
      <div className="grid grid-cols-2 items-end gap-3">
        <SelectField
          label="Type"
          value={item.type}
          options={itemTypes.map((t) => [t, typeNames[t]])}
          disabled={offline}
          onSave={(type) => save(changeType(item, type))}
        />
        <StatusButton status={item.status} offline={offline} onChange={(status) => save({ status })} />
      </div>
      <PlaceField
        key={`${item.type}-from`}
        plan={plan}
        label={twoPlaces ? 'From' : 'Place'}
        placeId={item.placeId}
        anywhere={item.type === 'flight'}
        onPick={(place) => save(changePlace(item, 'placeId', place))}
      />
      {twoPlaces && (
        <PlaceField plan={plan} label="To" placeId={item.toPlaceId} anywhere={item.type === 'flight'} onPick={(place) => save(changePlace(item, 'toPlaceId', place))} />
      )}
      <WhenFields item={item} startLabel={startLabel} endLabel={endLabel} offline={offline} save={save} />
      {length !== null && <p className={length > 0 ? 'text-muted' : 'text-danger'}>{length > 0 ? formatLength(length) : 'Ends before it starts'}</p>}
      {takesReservation(item.type) && (
        <label className="flex min-h-11 items-center gap-2">
          <input type="checkbox" className="size-5 accent-accent" checked={item.reserved ?? false} disabled={offline} onChange={(e) => save({ reserved: e.target.checked })} />
          Reservation made
        </label>
      )}
      {extras[item.type].map(([key, label]) => (
        <TextField key={key} label={label} value={item[key]} disabled={offline} onSave={(value) => save({ [key]: value })} />
      ))}
      {item.type !== 'note' && children}
      <TextField label="Notes" multiline value={item.notes} disabled={offline} onSave={(notes) => save({ notes })} />
    </div>
  )
}
