import { nameParts, rankResults, tripArea, type Near } from '../lib/near'
import { toPlace, type PhotonFeature } from '../lib/photon'
import type { PlaceFields } from '../lib/types'

async function askPhoton(params: Record<string, string>, signal: AbortSignal): Promise<PhotonFeature[]> {
  const query = new URLSearchParams({ limit: '8', lang: 'en', ...params })
  const response = await fetch(`https://photon.komoot.io/api/?${query}`, { signal })
  if (!response.ok) throw new Error(`Search answered ${response.status}`)
  return ((await response.json()) as { features: PhotonFeature[] }).features
}

const NEARBY_DEGREES = 0.5

/** Searches close to the trip and everywhere at once, so a nearby match is never crowded out. */
export async function searchPlaces(text: string, near: Near | undefined, signal: AbortSignal): Promise<PlaceFields[]> {
  if (!near) return rankResults(text, [], (await askPhoton({ q: text }, signal)).map(toPlace).filter((p) => p.name))
  const { lat, lng, wide } = near
  const bias = { q: text, lat: lat.toFixed(3), lon: lng.toFixed(3), zoom: wide ? '6' : '11' }
  const across = NEARBY_DEGREES / Math.cos((lat * Math.PI) / 180)
  const bbox = [lng - across, lat - NEARBY_DEGREES, lng + across, lat + NEARBY_DEGREES].map((n) => n.toFixed(3)).join()
  const [nearby, anywhere] = await Promise.all([
    wide ? [] : askPhoton({ ...bias, bbox }, signal),
    askPhoton(bias, signal),
  ])
  const places = (features: PhotonFeature[]) => features.map(toPlace).filter((p) => p.name)
  return rankResults(text, places(nearby), places(anywhere))
}

/** Finds the town, region or country in a trip's name, trying each part of the name in turn. */
export async function findTripArea(tripName: string, signal: AbortSignal): Promise<Near | undefined> {
  for (const q of nameParts(tripName)) {
    const area = tripArea(tripName, await askPhoton({ q }, signal))
    if (area) return area
  }
  return undefined
}

/** Where a typed address is, looking near the trip first. Undefined when the map knows no such address. */
export async function findAddress(address: string, near: Near | undefined, signal: AbortSignal): Promise<{ lat: number; lng: number } | undefined> {
  const bias: Record<string, string> = near ? { lat: near.lat.toFixed(3), lon: near.lng.toFixed(3), zoom: near.wide ? '6' : '10' } : {}
  // The whole address first; then without what comes before the street's number, such as a suite or the place's name.
  const tries = [...new Set([address, address.replace(/^[^\d,]*,\s*/, '')])].filter((q) => q.trim())
  for (const q of tries) {
    const [found] = await askPhoton({ q, limit: '1', ...bias }, signal)
    if (found) return { lat: found.geometry.coordinates[1], lng: found.geometry.coordinates[0] }
  }
  return undefined
}
