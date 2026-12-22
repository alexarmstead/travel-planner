import type { Planner } from '../../hooks/usePlanner'
import { changePlace, changeType } from '../../lib/draft'
import { hasTwoPlaces, typeNames } from '../../lib/items'
import { itemTypes, type ItemFields, type ItemType } from '../../lib/types'
import { formatLength, lengthMinutes } from '../../lib/zones'
import { SelectField, TextField } from '../Fields'
import { LockIcon } from '../Icons'
import { PlaceField } from './PlaceField'
import { WhenFields } from './WhenFields'

interface Props {
  plan: Planner
  item: ItemFields
  save: (changes: Partial<ItemFields>) => void
}
type TextKey = 'flightNumber' | 'provider' | 'confirmation' | 'roomType' | 'inclusions'

const extras: Record<ItemType, [TextKey, string][]> = {
  flight: [['flightNumber', 'Flight number'], ['provider', 'Airline'], ['confirmation', 'Confirmation']],
  stay: [['roomType', 'Room'], ['inclusions', 'Included'], ['provider', 'Booked with'], ['confirmation', 'Confirmation']],
  transfer: [['provider', 'Company'], ['confirmation', 'Confirmation']],
  activity: [['provider', 'Company'], ['inclusions', 'Included'], ['confirmation', 'Confirmation']],
  food: [['confirmation', 'Confirmation']],
  note: [],
}
const ends: Partial<Record<ItemType, [string, string]>> = {
  flight: ['Departure', 'Arrival'],
  transfer: ['Departure', 'Arrival'],
  stay: ['Check-in', 'Check-out'],
}

export function ItemForm({ plan, item, save }: Props) {
  const { offline } = plan
  const [startLabel, endLabel] = ends[item.type] ?? ['Start', 'End']
  const twoPlaces = hasTwoPlaces(item.type)
  const locked = item.status === 'locked'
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
        <button
          type="button"
          className={`btn gap-2 border-[1.5px] px-2 ${locked ? 'border-accent bg-accent text-on-accent' : 'border-dashed border-muted'}`}
          aria-pressed={locked}
          disabled={offline}
          onClick={() => save({ status: locked ? 'tentative' : 'locked' })}
        >
          <LockIcon locked={locked} />
          {locked ? 'Locked in' : 'Tentative'}
        </button>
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
      {extras[item.type].map(([key, label]) => (
        <TextField key={key} label={label} value={item[key]} disabled={offline} onSave={(value) => save({ [key]: value })} />
      ))}
      <TextField label="Notes" multiline value={item.notes} disabled={offline} onSave={(notes) => save({ notes })} />
    </div>
  )
}
