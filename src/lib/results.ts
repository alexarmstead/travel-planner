import { findMapsLink } from './mapsLink'
import { findSaved } from './photon'
import type { LatLng, Place, PlaceFields } from './types'

/** One search result. Its letter is the same in the list and on the map. */
export interface Result {
  letter: string
  place: PlaceFields
  savedId?: string
}

const SAVED_LIMIT = 4

/** Saved places that match come first, then new finds, each spot once. */
export function mergeResults(text: string, saved: Place[], found: PlaceFields[]): Result[] {
  const words = text.trim().toLowerCase()
  const matches = words ? saved.filter((p) => p.name.toLowerCase().includes(words)).slice(0, SAVED_LIMIT) : []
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

/**
 * Opens the place in Google Maps, which has ratings and photos: by the link it came from, by name and
 * address, or by its coordinates for a pin that Google would not know by name.
 */
export function googleMapsUrl({ name, address, url, lat, lng }: PlaceFields): string {
  const link = findMapsLink(url)
  if (link) return link
  const query = address ? [name, address].filter(Boolean).join(', ') : `${lat},${lng}`
  return `https://www.google.com/maps/search/?${new URLSearchParams({ api: '1', query })}`
}
