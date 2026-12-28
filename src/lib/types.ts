/** `sight` is no longer offered, but older places still have it. */
export const categories = ['activity', 'winery', 'food', 'cocktails', 'stay', 'transport', 'other', 'sight'] as const
export type Category = (typeof categories)[number]

export interface PlaceFields {
  name: string
  lat: number
  lng: number
  address: string
  category: Category
  url: string
  notes: string
  /** Google's id for the place. It may be kept; what Google says about the place may not. */
  /** Set aside: off the Places list, the map and every suggestion, and still there to bring back. */
  archived?: boolean
  googleId?: string
}
export interface Place extends PlaceFields {
  id: string
}

/** Where the trip starts and ends: one record per trip, kept apart from the places to visit. */
export interface HomeFields {
  name: string
  lat: number
  lng: number
  address: string
}

export const itemTypes = ['flight', 'stay', 'transfer', 'activity', 'winery', 'food', 'cocktails', 'note'] as const
export type ItemType = (typeof itemTypes)[number]
export type Status = 'tentative' | 'locked'
export type StatusFilter = 'all' | Status

/** Local wall-clock time and its zone. An empty time means "any time that day". */
export interface When {
  date: string
  time: string
  tz: string
}

export type Mode = 'drive' | 'walk'
/** What someone chose for the way to a plan. `minutes` is their own number, which always wins. */
export interface TravelChoice {
  mode?: Mode
  minutes?: number | null
  /** When this way sets off, once it has been carried onto the clock by hand (HH:MM). */
  time?: string | null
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
  /** For a winery or a restaurant: whether the table or tasting is booked. */
  reserved?: boolean
  /** Choices for the ways to this plan, by `pairKey` of the two places. */
  travel?: Record<string, TravelChoice>
}
export interface Item extends ItemFields {
  id: string
}

export interface LatLng {
  lat: number
  lng: number
}

/** Kept beside a plan, for the people who may edit the trip. */
export interface BookingFields {
  confirmation: string
}

/** The code in a trip's link, and in the record of whoever joined by it. */
export interface LinkFields {
  code: string
}

/** A calculated route, kept so that it is asked for only once. */
export interface RouteFields {
  from: LatLng
  to: LatLng
  mode: Mode
  minutes: number
  km: number
  /** The line as an encoded polyline, because Firestore cannot hold lists of lists. */
  geometry: string
}

/** Always for the whole party. Money is in whole cents. */
export interface Payment {
  label: string
  amount: number | null
  dueDate: string
  paidDate: string
}

export type Basis = 'perPerson' | 'total'
export interface CostFields {
  label: string
  /** The plan it pays for, whose status it takes. Empty for a cost on its own. */
  itemId: string
  /** As typed: per person or in total, whichever `basis` says. Null means no price yet. */
  amount: number | null
  basis: Basis
  people: number
  status: Status
  /** Ticked when the whole price is paid. */
  paid?: boolean
  /** From when payments were entered one by one, with deposits and due dates. Still counted; no longer edited. */
  payments: Record<string, Payment>
}
export interface Cost extends CostFields {
  id: string
}
