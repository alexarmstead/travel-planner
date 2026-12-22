import { findMapsLink } from './mapsLink'
import { findSaved } from './photon'
import type { LatLng, Mode, Place, PlaceFields } from './types'

/** One search result. Its letter is the same in the list and on the map. */
export interface Result {
  letter: string
  place: PlaceFields
  savedId?: string
}

const SAVED_LIMIT = 4

/** Saved places that match come first, then new finds, each spot once. */
export function mergeResults(text: string, saved: Place[], found: PlaceFields[]): Result[] {
  const words = text.trim().toLowerCase().split(/[\s,]+/).filter(Boolean)
  // "Cafe Testville" finds the cafe in Testville, but the town alone does not find everything in it.
  const matches = words.length
    ? saved
        .filter(({ name, address }) => words.some((w) => name.toLowerCase().includes(w)) && words.every((w) => `${name} ${address}`.toLowerCase().includes(w)))
        .slice(0, SAVED_LIMIT)
    : []
  const fresh = found.filter((f) => !findSaved(matches, f))
  return [
    ...matches.map(({ id, ...place }) => ({ place, savedId: id })),
    ...fresh.map((place) => ({ place, savedId: findSaved(saved, place)?.id })),
  ].map((result, i) => ({ letter: String.fromCharCode(65 + i), ...result }))
}

const CLOSE_DEGREES = 0.6

/** The results worth framing together: those around the first one, so a far-off namesake does not zoom the map out. */
export const closeTogether = <T extends LatLng>(places: T[]): T[] =>
  places.filter((p) => Math.hypot(p.lat - places[0].lat, p.lng - places[0].lng) < CLOSE_DEGREES)

const SEARCH = 'https://www.google.com/maps/search/?'

/**
 * Opens the place in Google Maps, which has ratings and photos: by the link it came from, by name and
 * address, or by its coordinates for a pin that Google would not know by name.
 */
export function googleMapsUrl({ name, address, url, lat, lng, googleId }: PlaceFields): string {
  const link = findMapsLink(url)
  if (link) return link
  if (googleId && isNamed({ name, address })) return `${SEARCH}${new URLSearchParams({ api: '1', query: name || `${lat},${lng}`, query_place_id: googleId })}`
  const query = address ? [name, address].filter(Boolean).join(', ') : `${lat},${lng}`
  return `${SEARCH}${new URLSearchParams({ api: '1', query })}`
}

type Stop = Pick<PlaceFields, 'name' | 'address' | 'lat' | 'lng' | 'googleId'>
/** A pin dropped by hand has no name that Google could know, so an id found for it is some other place's. */
export const isNamed = ({ name, address }: Pick<PlaceFields, 'name' | 'address'>) => Boolean(name && (address || name !== 'Pinned place'))
const idOf = (stop: Stop) => (isNamed(stop) && stop.googleId) || ''

/** A name alone could be anywhere, so without an address the spot itself is given. */
const stopText = ({ name, address, lat, lng }: Stop) => (address ? [name, address].filter(Boolean).join(', ') : `${lat},${lng}`)

/** Directions in Google Maps: from where the phone is, or from another place. */
export function directionsUrl(to: Stop, { from, mode }: { from?: Stop; mode?: Mode } = {}): string {
  return `https://www.google.com/maps/dir/?${new URLSearchParams({
    api: '1',
    ...(from && { origin: stopText(from), ...(idOf(from) && { origin_place_id: idOf(from) }) }),
    destination: stopText(to),
    ...(idOf(to) && { destination_place_id: idOf(to) }),
    ...(mode && { travelmode: mode === 'walk' ? 'walking' : 'driving' }),
  })}`
}

/** Phones follow at most three stops between the ends, so a longer day becomes several routes, each starting where the last ended. */
const ROUTE_STOPS = 5
/** A day's stops in order, as routes in Google Maps. Empty with fewer than two stops. */
export function dayRouteUrls(stops: Stop[]): string[] {
  const urls: string[] = []
  for (let at = 0; at < stops.length - 1; at += ROUTE_STOPS - 1) {
    const part = stops.slice(at, at + ROUTE_STOPS)
    const middle = part.slice(1, -1).map(stopText)
    urls.push(`https://www.google.com/maps/dir/?${new URLSearchParams({
      api: '1', origin: stopText(part[0]), destination: stopText(part.at(-1)!), ...(middle.length && { waypoints: middle.join('|') }),
    })}`)
  }
  return urls
}

/** The street outside, as Google Maps shows it. */
export const streetViewUrl = ({ lat, lng }: LatLng) =>
  `https://www.google.com/maps/@?${new URLSearchParams({ api: '1', map_action: 'pano', viewpoint: `${lat},${lng}` })}`
