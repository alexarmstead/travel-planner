import { addDays } from './dates'
import { defaultMinutes, typeForCategory, zoneOnDay } from './items'
import { shiftWhen } from './times'
import type { Item, ItemFields, ItemType, Place } from './types'
import { deviceZone, lengthMinutes, zoneAt } from './zones'

/** A new item: tentative, on one day, in the zone of its place or of the plans before it. */
export function blankItem({ date, time = '', place, type = place ? typeForCategory(place.category) : 'activity' }: { date: string; time?: string; place?: Place; type?: ItemType }, items: Item[]): ItemFields {
  const start = { date, time, tz: place ? zoneAt(place) : zoneOnDay(items, date, deviceZone()) }
  return {
    type,
    title: '',
    status: 'tentative',
    placeId: place?.id ?? '',
    toPlaceId: '',
    start,
    end: defaultEnd(type, start),
    sortOrder: Date.now(),
    confirmation: '',
    provider: '',
    flightNumber: '',
    roomType: '',
    inclusions: '',
    notes: '',
  }
}

const defaultEnd = (type: ItemType, start: ItemFields['start']) =>
  type === 'stay' ? { ...start, date: addDays(start.date, 1), time: '' } : start.time ? shiftWhen(start, 0, defaultMinutes(type)) : start

/** Only a stay needs a later end date, so switching to or from one resets the end. */
export function changeType(item: ItemFields, type: ItemType): Partial<ItemFields> {
  if ((type === 'stay') === (item.type === 'stay')) {
    // A length nobody changed follows the new kind of plan.
    const untouched = item.start.time && lengthMinutes(item.start, item.end) === defaultMinutes(item.type)
    return untouched ? { type, end: { ...defaultEnd(type, item.start), tz: item.end.tz } } : { type }
  }
  return { type, end: { ...defaultEnd(type, item.start), tz: item.end.tz } }
}

/** Times are local to their place, so a new place brings its zone along. */
export function changePlace(item: ItemFields, field: 'placeId' | 'toPlaceId', place: Place | undefined): Partial<ItemFields> {
  if (!place) return { [field]: '' }
  const tz = zoneAt(place)
  const start = { ...item.start, tz }
  const end = { ...item.end, tz }
  if (field === 'toPlaceId') return { toPlaceId: place.id, end }
  return { placeId: place.id, start, ...(item.toPlaceId && item.type !== 'stay' ? {} : { end }) }
}
