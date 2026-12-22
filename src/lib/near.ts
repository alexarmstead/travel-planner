import type { PhotonFeature } from './photon'
import { findSaved } from './photon'
import type { LatLng, Place, PlaceFields } from './types'

/** Where a search should look first. `wide` means a whole region or country, too big to call nearby. */
export interface Near extends LatLng {
  wide?: boolean
}

const middle = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]

/** The heart of a group of places. Airports and stations are left out: they are often at home. */
export function centerOf(places: Place[]): Near | undefined {
  const there = places.filter((p) => p.category !== 'transport')
  if (!there.length) return undefined
  return { lat: middle(there.map((p) => p.lat)), lng: middle(there.map((p) => p.lng)) }
}

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** The parts of a trip's name that could be a place: "Santa Barbara 2030" or "Spain & Portugal". */
export const nameParts = (tripName: string) =>
  tripName.split(/[&,/:+()–—-]|\band\b/i).map((p) => p.replace(/\b\d+\b/g, '').trim()).filter((p) => p.length > 2)

/** Accepts only a town, region or country whose own name is in the trip's name, never a loose match. */
export function tripArea(tripName: string, features: PhotonFeature[]): Near | undefined {
  const name = plain(tripName)
  const hit = features.find(
    ({ properties: p }) => /^(place|boundary)$/.test(p.osm_key ?? '') && p.name && name.includes(plain(p.name)),
  )
  if (!hit) return undefined
  const [lng, lat] = hit.geometry.coordinates
  return { lat, lng, wide: /^(country|state|region|province|continent)$/.test(hit.properties.osm_value ?? '') }
}

const TRIP_KM = 150

/** True when a place is close enough to a trip to belong to it without asking. */
export function isNear(place: LatLng, near: Near | undefined): boolean {
  if (!near || near.wide) return false
  const north = (place.lat - near.lat) * 111
  const east = (place.lng - near.lng) * 111 * Math.cos((near.lat * Math.PI) / 180)
  return Math.hypot(north, east) < TRIP_KM
}

const LIMIT = 8

/** Nearby places that match every word come first, then the best matches anywhere, then looser nearby ones. */
export function rankResults(query: string, nearby: PlaceFields[], anywhere: PlaceFields[]): PlaceFields[] {
  const words = plain(query).split(/[\s,]+/).filter(Boolean)
  const matches = (p: PlaceFields) => words.every((w) => plain(`${p.name} ${p.address}`).includes(w))
  const ranked = [...nearby.filter(matches), ...anywhere, ...nearby.filter((p) => !matches(p))]
  const kept: Place[] = []
  for (const place of ranked) if (!findSaved(kept, place)) kept.push({ ...place, id: '' })
  return kept.slice(0, LIMIT).map(({ id: _, ...place }) => place)
}
