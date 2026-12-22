import type { Planner } from '../../hooks/usePlanner'
import { formatDay } from '../../lib/dates'
import { changePlace, changeType } from '../../lib/draft'
import { hasTwoPlaces, takesReservation, typeNames } from '../../lib/items'
import { itemTypes, type ItemFields, type ItemType } from '../../lib/types'
import { formatLength, lengthMinutes } from '../../lib/zones'
import { DateField, SelectField, TextField } from '../Fields'
import { Icon } from '../Icons'
import { PlaceField } from './PlaceField'
import { StatusButton } from './StatusButton'
import { hasOwnEnd, ZoneField } from './WhenFields'

export interface PartProps {
  plan: Planner
  item: ItemFields
  save: (changes: Partial<ItemFields>) => void
}
type TextKey = 'flightNumber' | 'provider' | 'confirmation' | 'roomType' | 'inclusions'
type Extra = [TextKey, string]

const confirmation: Extra = ['confirmation', 'Confirmation']
/** What matters about a plan of each kind, shown at once. */
const key: Partial<Record<ItemType, Extra[]>> = {
  flight: [['flightNumber', 'Flight number'], ['provider', 'Airline'], confirmation],
  stay: [['roomType', 'Room'], confirmation],
}
/** The rest, which waits under "More details". */
const rest: Partial<Record<ItemType, Extra[]>> = {
  stay: [['inclusions', 'Included'], ['provider', 'Booked with']],
  transfer: [['provider', 'Company'], confirmation],
  activity: [['provider', 'Company'], ['inclusions', 'Included'], confirmation],
  winery: [confirmation],
  food: [confirmation],
  cocktails: [confirmation],
}

function TextFields({ plan, item, save, fields }: PartProps & { fields: Extra[] }) {
  return fields.map(([name, label]) => (
    <TextField key={name} label={label} value={item[name]} disabled={plan.offline} onSave={(value) => save({ [name]: value })} />
  ))
}

export function KeyFields(props: PartProps) {
  const fields = key[props.item.type]
  return fields ? <div className="grid grid-cols-2 items-end gap-x-3 gap-y-4 [&>:first-child:nth-last-child(3)]:col-span-2"><TextFields {...props} fields={fields} /></div> : null
}

export function RestFields(props: PartProps) {
  const { plan, item, save } = props
  return (
    <>
      <TextFields {...props} fields={rest[item.type] ?? []} />
      {item.type === 'flight' && item.placeId && <ZoneField item={item} end="start" offline={plan.offline} save={save} />}
      {item.type === 'flight' && item.toPlaceId && <ZoneField item={item} end="end" offline={plan.offline} save={save} />}
      {!hasOwnEnd(item.type) && (
        <DateField label="End" value={item.end.date} min={item.start.date} disabled={plan.offline} onSave={(date) => save({ end: { ...item.end, date } })} />
      )}
    </>
  )
}

/** What is filled in under "More details", readable without opening it. */
export function FilledIn({ item }: { item: ItemFields }) {
  const filled = [
    ...(rest[item.type] ?? []).map(([name, label]) => [label, item[name]]),
    ['Ends', !hasOwnEnd(item.type) && item.end.date !== item.start.date ? formatDay(item.end.date) : ''],
  ].filter(([, value]) => value)
  if (!filled.length) return null
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 select-text">
      {filled.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-muted">{label}</dt>
          <dd className="min-w-0 break-words whitespace-pre-line">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

export const TitleField = ({ plan, item, save }: PartProps) => (
  <TextField label="Title" value={item.title} disabled={plan.offline} onSave={(title) => save({ title })} />
)

export const TypeField = ({ plan, item, save }: PartProps) => (
  <SelectField
    label="Type"
    value={item.type}
    options={itemTypes.map((t) => [t, typeNames[t]])}
    disabled={plan.offline}
    onSave={(type) => save(changeType(item, type))}
  />
)

export function PlaceFieldsOf({ plan, item, save }: PartProps) {
  const two = hasTwoPlaces(item.type)
  const anywhere = item.type === 'flight'
  return (
    <>
      <PlaceField key={`${item.type}-from`} plan={plan} label={two ? 'From' : 'Place'} placeId={item.placeId} anywhere={anywhere} onPick={(place) => save(changePlace(item, 'placeId', place))} />
      {two && <PlaceField plan={plan} label="To" placeId={item.toPlaceId} anywhere={anywhere} onPick={(place) => save(changePlace(item, 'toPlaceId', place))} />}
    </>
  )
}

/** Whether the plan is certain, and whether its table or tasting is booked: one tap each. */
export function Certain({ plan, item, save }: PartProps) {
  const reserved = item.reserved ?? false
  return (
    <div className={`grid gap-3 ${takesReservation(item.type) ? 'grid-cols-[1fr_1.25fr]' : ''}`}>
      <StatusButton status={item.status} offline={plan.offline} onChange={(status) => save({ status })} />
      {takesReservation(item.type) && (
        <label className={`btn relative gap-1.5 border-[1.5px] px-1.5 text-center leading-tight has-focus-visible:outline-2 has-focus-visible:outline-accent ${plan.offline ? 'opacity-45' : 'cursor-pointer'} ${reserved ? 'border-accent bg-accent text-on-accent' : 'border-dashed border-muted'}`}>
          <input type="checkbox" className="absolute inset-0 size-full cursor-[inherit] opacity-0" checked={reserved} disabled={plan.offline} onChange={(e) => save({ reserved: e.target.checked })} />
          {reserved ? <Icon name="check" className="size-5" /> : <span aria-hidden className="size-4.5 shrink-0 rounded-sm border-[1.5px] border-current" />}
          Reservation made
        </label>
      )}
    </div>
  )
}

export function Length({ item }: { item: ItemFields }) {
  const length = item.type === 'stay' ? null : lengthMinutes(item.start, item.end)
  if (length === null) return null
  return <p className={length > 0 ? 'text-muted' : 'text-danger'}>{length > 0 ? formatLength(length) : 'Ends before it starts'}</p>
}
