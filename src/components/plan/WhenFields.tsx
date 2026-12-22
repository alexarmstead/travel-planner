import { changeEndTime, changeStart, hasTwoPlaces } from '../../lib/items'
import type { ItemFields, ItemType } from '../../lib/types'
import { DateField, SelectField, TimeField } from '../Fields'

interface Props {
  item: ItemFields
  offline: boolean
  save: (changes: Partial<ItemFields>) => void
}

const ends: Partial<Record<ItemType, [string, string]>> = {
  flight: ['Departure', 'Arrival'],
  transfer: ['Departure', 'Arrival'],
  stay: ['Check-in', 'Check-out'],
}
/** Flights, transfers and stays often end on another day. Other plans keep their end date under "More details". */
export const hasOwnEnd = (type: ItemType) => type === 'stay' || hasTwoPlaces(type)

let zones: [string, string][] | undefined
/** Every zone, plus the item's own in case this browser lists it under another name. */
function zoneOptions(current: string): [string, string][] {
  zones ??= Intl.supportedValuesOf('timeZone').map((z) => [z, z.replaceAll('_', ' ')])
  return zones.some(([z]) => z === current) ? zones : [[current, current.replaceAll('_', ' ')], ...zones]
}

/** A flight's zone. Its airport gives it, so it waits under "More details" once the airport is known. */
export function ZoneField({ item, end, offline, save }: Props & { end: 'start' | 'end' }) {
  const when = item[end]
  const label = ends[item.type]?.[end === 'start' ? 0 : 1]
  return <SelectField label={`${label} time zone`} value={when.tz} options={zoneOptions(when.tz)} disabled={offline} onSave={(tz) => save({ [end]: { ...when, tz } })} />
}

export function WhenFields({ item, offline, save }: Props) {
  const { start, end, type } = item
  const [startLabel, endLabel] = ends[type] ?? ['Start', 'End']
  const isFlight = type === 'flight'
  const startDate = <DateField label={startLabel} value={start.date} disabled={offline} onSave={(date) => save(changeStart(item, { ...start, date }))} />
  const startTime = <TimeField label={`${startLabel} time`} value={start.time} disabled={offline} onSave={(time) => save(changeStart(item, { ...start, time }))} />
  const endTime = (
    <TimeField
      label={`${endLabel} time`}
      value={end.time}
      disabled={offline}
      onSave={(time) => save({ end: type === 'stay' ? { ...end, time } : changeEndTime(item, time) })}
    />
  )
  if (!hasOwnEnd(type)) {
    return (
      <div className="@container">
        <div className="grid grid-cols-2 gap-x-2 gap-y-3 @min-[20.5rem]:grid-cols-[1.25fr_1fr_1fr] [&>:first-child]:col-span-2 @min-[20.5rem]:[&>:first-child]:col-span-1 [&_input]:px-2 [&_input::-webkit-calendar-picker-indicator]:ms-0 [&_input::-webkit-calendar-picker-indicator]:w-3.5 [&_input::-webkit-calendar-picker-indicator]:p-0">
          {startDate}{startTime}{endTime}
        </div>
      </div>
    )
  }
  return (
    <>
      <div className="grid grid-cols-2 gap-3">{startDate}{startTime}</div>
      {isFlight && !item.placeId && <ZoneField item={item} end="start" offline={offline} save={save} />}
      <div className="grid grid-cols-2 gap-3">
        {/* A flight over the date line can land the day before it leaves. */}
        <DateField label={endLabel} value={end.date} min={isFlight ? undefined : start.date} disabled={offline} onSave={(date) => save({ end: { ...end, date } })} />
        {endTime}
      </div>
      {isFlight && !item.toPlaceId && <ZoneField item={item} end="end" offline={offline} save={save} />}
    </>
  )
}
