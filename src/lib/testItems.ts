import type { Item, ItemType, Place, When } from './types'

/** Reads "2030-01-02 09:30" or "2030-01-02". */
export function when(text: string, tz = 'UTC'): When {
  const [date, time = ''] = text.split(' ')
  return { date, time, tz }
}

let order = 0
export function testItem(id: string, type: ItemType, start: string, end = start.slice(0, 10), more: Partial<Item> = {}): Item {
  return {
    id, type, title: id, status: 'tentative', placeId: '', toPlaceId: '',
    start: when(start), end: when(end), sortOrder: order++,
    confirmation: '', provider: '', flightNumber: '', roomType: '', inclusions: '', notes: '', ...more,
  }
}

export const testPlace = (id: string, lat = 0, lng = 0): Place => ({
  id, name: id, lat, lng, address: '', category: 'sight', url: '', notes: '',
})
