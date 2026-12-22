import { guessKind } from './guessKind'
import type { Category, LatLng, Place, PlaceFields } from './types'

export interface PhotonFeature {
  geometry: { coordinates: [number, number] }
  properties: Partial<
    Record<
      'name' | 'housenumber' | 'street' | 'district' | 'city' | 'state' | 'country' | 'osm_key' | 'osm_value',
      string
    >
  >
}

const stays = /^(hotel|guest_house|hostel|motel|apartment|chalet|camp_site|caravan_site|resort|alpine_hut|wilderness_hut)$/
const wineries = /^(winery|wine|wine_cellar)$/
const drinks = /^(bar|pub|nightclub|biergarten|brewery|distillery)$/
const foods = /^(restaurant|cafe|fast_food|food_court|ice_cream|bakery)$/
const transit = /^(ferry_terminal|bus_station|taxi|car_rental|parking|fuel)$/

export function categoryOf(key = '', value = ''): Category {
  if (stays.test(value)) return 'stay'
  if (wineries.test(value)) return 'winery'
  if (drinks.test(value)) return 'cocktails'
  if (foods.test(value)) return 'food'
  if (/^(aeroway|railway|public_transport|aerialway)$/.test(key) || transit.test(value)) return 'transport'
  if (/^(tourism|historic|natural|boundary)$/.test(key) || /^(park|nature_reserve|garden)$/.test(value)) return 'activity'
  if (/^(leisure|sport)$/.test(key) || /^(theatre|cinema|arts_centre|marketplace|spa)$/.test(value)) return 'activity'
  return 'other'
}

export function toPlace({ geometry, properties: p }: PhotonFeature): PlaceFields {
  const street = [p.housenumber, p.street].filter(Boolean).join(' ')
  const name = p.name || street || p.city || p.country || ''
  const address = [...new Set([street, p.district, p.city, p.state, p.country])].filter((part) => part && part !== name)
  const [lng, lat] = geometry.coordinates
  const category = categoryOf(p.osm_key, p.osm_value)
  // The map often knows no kind, and then the name may. Streets and towns are named after anything.
  const named = category === 'other' && p.name && !/^(highway|place|boundary)$/.test(p.osm_key ?? '')
  return { name, lat, lng, address: address.join(', '), category: (named && guessKind(p.name!)) || category, url: '', notes: '' }
}

const near = (a: LatLng, b: LatLng) => Math.abs(a.lat - b.lat) < 0.001 && Math.abs(a.lng - b.lng) < 0.001

/** A saved place that is the same spot under the same name, so nothing is saved twice. */
export const findSaved = (places: Place[], found: PlaceFields) =>
  places.find((p) => near(p, found) && p.name.toLowerCase() === found.name.toLowerCase())
