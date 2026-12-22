export const categories = ['stay', 'food', 'sight', 'activity', 'transport', 'other'] as const
export type Category = (typeof categories)[number]

export interface PlaceFields {
  name: string
  lat: number
  lng: number
  address: string
  category: Category
  url: string
  notes: string
}
export interface Place extends PlaceFields {
  id: string
}

export const itemTypes = ['flight', 'stay', 'transfer', 'activity', 'food', 'note'] as const
export type ItemType = (typeof itemTypes)[number]
export type Status = 'tentative' | 'locked'
export type StatusFilter = 'all' | Status

/** Local wall-clock time and its zone. An empty time means "any time that day". */
export interface When {
  date: string
  time: string
  tz: string
}

export interface ItemFields {
  type: ItemType
  title: string
  status: Status
  placeId: string
  toPlaceId: string
  start: When
  end: When
  sortOrder: number
  confirmation: string
  provider: string
  flightNumber: string
  roomType: string
  inclusions: string
  notes: string
}
export interface Item extends ItemFields {
  id: string
}

export interface LatLng {
  lat: number
  lng: number
}
