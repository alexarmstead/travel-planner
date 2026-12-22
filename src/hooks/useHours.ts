import { askHours } from '../data/worker'
import type { HoursMap } from '../lib/suggest'
import type { Place } from '../lib/types'

/** Hours already asked for since the app was opened. Google does not allow keeping them longer. */
const seen: HoursMap = new Map()
/** Places Google does not know, so they are not asked for with every message. */
const unknown = new Set<string>()
const BATCH = 20

/** The hours already known, without asking anyone. */
export const knownHours = (places: Place[]): HoursMap => new Map(places.flatMap((p) => (seen.has(p.id) ? [[p.id, seen.get(p.id)!]] : [])))

/**
 * Opening hours for these places, from Google Maps. Places it cannot find are simply left out.
 * `remember` is told each place's Google id the first time it is learned.
 */
export async function loadHours(places: Place[], remember: (id: string, googleId: string) => void): Promise<HoursMap> {
  const missing = places.filter((p) => !seen.has(p.id) && !unknown.has(p.id))
  for (let i = 0; i < missing.length; i += BATCH) {
    const batch = missing.slice(i, i + BATCH)
    const found = await askHours(batch.map(({ id, name, address, lat, lng, googleId }) => ({ key: id, name, address, lat, lng, googleId })))
    for (const { key, googleId, ...hours } of found) {
      seen.set(key, hours)
      if (googleId && batch.find((p) => p.id === key)?.googleId !== googleId) remember(key, googleId)
    }
    for (const { id } of batch) if (!seen.has(id)) unknown.add(id)
  }
  return knownHours(places)
}
