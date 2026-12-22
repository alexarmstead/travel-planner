import { withKind } from '../lib/guessKind'
import { readMapsLink, splitLinkText } from '../lib/mapsLink'
import type { Near } from '../lib/near'
import { findSaved } from '../lib/photon'
import type { PlaceFields } from '../lib/types'
import { searchPlaces } from './search'

export interface LinkPlaces {
  /** The name and address in the link, as shared. */
  text: string
  found: PlaceFields[]
  /** True when the first place comes from the link's own coordinates or street address, not from its name alone. */
  exact: boolean
  /** When a page is about an event or a booking. */
  when?: { date: string; time: string }
}

/** Finds the place behind a full Google Maps address. `link` is what the place remembers as its link. */
export async function placesFromLink(url: string, link: string, near: Near | undefined, signal: AbortSignal): Promise<LinkPlaces> {
  const read = readMapsLink(url)
  const text = splitLinkText(read.name)
  if (read.at) {
    const place = withKind({ name: text.name || 'Pinned place', ...read.at, address: text.address, category: 'other', url: link, notes: '' })
    return { text: read.name, found: [place], exact: true }
  }
  if (!text.name) return { text: '', found: [], exact: false }
  const firstMatch = async (queries: string[]) => {
    for (const query of queries) {
      const found = await searchPlaces(query, near, signal)
      if (found.length) return found
    }
    return []
  }
  const spots = await firstMatch(text.addressSearches)
  // With the street address found, the name only adds other choices, so failing to look it up is no loss.
  const named = await firstMatch(text.nameSearches).catch((error) => {
    if (spots.length) return []
    throw error
  })
  // The shared street address leads, under the shared name; matches by name follow.
  const category = named[0]?.name === text.name ? named[0].category : undefined
  const spot = spots.slice(0, 1).map((p) => ({ ...p, name: text.name, address: text.address, category: category ?? p.category })).map(withKind)
  const others = named.filter((n) => !findSaved(spot.map((s) => ({ ...s, id: '' })), n))
  return { text: read.name, found: [...spot, ...others].map((p) => ({ ...p, url: link })), exact: spot.length > 0 }
}
