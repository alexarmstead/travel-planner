import { changeEndTime, changeStart } from '../../lib/items'
import type { ItemFields } from '../../lib/types'
import { DateField, SelectField, TimeField } from '../Fields'

interface Props {
  item: ItemFields
  startLabel: string
  endLabel: string
  offline: boolean
  save: (changes: Partial<ItemFields>) => void
}

let zones: [string, string][] | undefined
/** Every zone, plus the item's own in case this browser lists it under another name. */
function zoneOptions(current: string): [string, string][] {
  zones ??= Intl.supportedValuesOf('timeZone').map((z) => [z, z.replaceAll('_', ' ')])
  return zones.some(([z]) => z === current) ? zones : [[current, current.replaceAll('_', ' ')], ...zones]
}

export function WhenFields({ item, startLabel, endLabel, offline, save }: Props) {
  const { start, end, type } = item
  const isFlight = type === 'flight'
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <DateField label={startLabel} value={start.date} disabled={offline} onSave={(date) => save(changeStart(item, { ...start, date }))} />
        <TimeField label={`${startLabel} time`} value={start.time} disabled={offline} onSave={(time) => save(changeStart(item, { ...start, time }))} />
      </div>
      {isFlight && (
        <SelectField label={`${startLabel} time zone`} value={start.tz} options={zoneOptions(start.tz)} disabled={offline} onSave={(tz) => save({ start: { ...start, tz } })} />
      )}
      <div className="grid grid-cols-2 gap-3">
        {/* A flight over the date line can land the day before it leaves. */}
        <DateField label={endLabel} value={end.date} min={isFlight ? undefined : start.date} disabled={offline} onSave={(date) => save({ end: { ...end, date } })} />
        <TimeField
          label={`${endLabel} time`}
          value={end.time}
          disabled={offline}
          onSave={(time) => save({ end: type === 'stay' ? { ...end, time } : changeEndTime(item, time) })}
        />
      </div>
      {isFlight && (
        <SelectField label={`${endLabel} time zone`} value={end.tz} options={zoneOptions(end.tz)} disabled={offline} onSave={(tz) => save({ end: { ...end, tz } })} />
      )}
    </>
  )
}
