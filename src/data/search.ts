import { auth } from '../firebase'
import { nameParts, rankResults, tripArea, type Near } from '../lib/near'
import { toPlace, type PhotonFeature } from '../lib/photon'
import type { PlaceFields } from '../lib/types'
import { workerUrl } from '../workerConfig'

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

/** Asks the Worker where a short Google Maps link leads. */
export async function resolveLink(url: string, signal: AbortSignal): Promise<string> {
  const token = await auth.currentUser?.getIdToken()
  const response = await fetch(`${workerUrl}/resolve`, {
    method: 'POST',
    signal,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
  })
  if (!response.ok) throw new Error(`The link answered ${response.status}`)
  return ((await response.json()) as { url: string }).url
}
