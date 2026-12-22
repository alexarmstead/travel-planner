import { auth } from '../firebase'
import { toPlace, type PhotonFeature } from '../lib/photon'
import type { LatLng, PlaceFields } from '../lib/types'
import { workerUrl } from '../workerConfig'

export async function searchPlaces(text: string, near: LatLng | undefined, signal: AbortSignal): Promise<PlaceFields[]> {
  const query = new URLSearchParams({ q: text, limit: '8', lang: 'en' })
  if (near) {
    query.set('lat', near.lat.toFixed(3))
    query.set('lon', near.lng.toFixed(3))
  }
  const response = await fetch(`https://photon.komoot.io/api/?${query}`, { signal })
  if (!response.ok) throw new Error(`Search answered ${response.status}`)
  const { features } = (await response.json()) as { features: PhotonFeature[] }
  return features.map(toPlace).filter((p) => p.name)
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
