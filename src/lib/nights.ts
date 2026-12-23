import { addDays, tripDays } from './dates'
import { itemDays } from './items'
import type { Item, Place, Status } from './types'

/** A run of nights in one place, or a run of nights with nowhere to sleep yet. */
export interface Base {
  /** The first night. */
  from: string
  nights: number
  /** The stay that covers the first night; none means no hotel yet. */
  item?: Item
  name: string
  /** The town, when the hotel's address gives one. */
  town: string
  status?: Status
}

/**
 * The town in an address that begins with a street and its number: "1 Main St, Healdsburg, CA 95448, USA".
 * It is the first part after the street with no number in it. Other addresses do not say which part is the town.
 */
export function townOf(address: string): string {
  const [street, ...rest] = address.split(',').map((p) => p.trim()).filter(Boolean)
  if (!street || !/\d/.test(street)) return ''
  return rest.find((part) => !/\d/.test(part) && !/^[A-Z]{2}$/.test(part)) ?? ''
}

/** Where each night of the trip is spent, in order. A booked stay wins over a tentative one for the same night. */
export function tripBases(startDate: string, endDate: string, items: Item[], places: Map<string, Place>): Base[] {
  const stays = items.filter((i) => i.type === 'stay').sort((a, b) => Number(b.status === 'locked') - Number(a.status === 'locked') || a.sortOrder - b.sortOrder)
  const bases: (Base & { key: string })[] = []
  for (const night of tripDays(startDate, addDays(endDate, -1))) {
    const item = stays.find((s) => itemDays(s).includes(night))
    const key = item ? item.placeId || item.id : ''
    const last = bases.at(-1)
    if (last && last.key === key && (key || !last.item)) {
      last.nights++
      continue
    }
    const place = item && places.get(item.placeId)
    bases.push({ key, from: night, nights: 1, item, name: item ? item.title || place?.name || 'Hotel' : '', town: place ? townOf(place.address) : '', status: item?.status })
  }
  return bases.map(({ key: _, ...base }) => base)
}

export const nightsText = (nights: number) => `${nights} ${nights === 1 ? 'night' : 'nights'}`
