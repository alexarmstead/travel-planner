import { useEffect, useState } from 'react'
import { resolveLink, searchPlaces } from '../data/search'
import { findMapsLink, isShortLink, readMapsLink, splitLinkText } from '../lib/mapsLink'
import type { Near } from '../lib/near'
import { findSaved } from '../lib/photon'
import type { PlaceFields } from '../lib/types'

const DELAY_MS = 300
const MIN_LETTERS = 3

export interface SearchState {
  found: PlaceFields[]
  busy: boolean
  message: string
  /** Set when a link holds no usable location: the name to give a pin dropped by hand. */
  pinName?: string
}
const idle: SearchState = { found: [], busy: false, message: '' }

/** Searches by name, address or Google Maps link. `near` is read when the search runs. */
export function useSearch(text: string, near: () => Near | undefined): SearchState {
  const [state, setState] = useState(idle)
  const query = text.trim()
  useEffect(() => {
    const link = findMapsLink(query)
    if (!link && query.length < MIN_LETTERS) return setState(idle)
    const abort = new AbortController()
    setState((s) => ({ ...idle, found: link ? [] : s.found, busy: true }))
    const run = link ? fromLink(link, near(), abort.signal) : byName(query, near(), abort.signal)
    run.then((next) => abort.signal.aborted || setState(next))
    return () => abort.abort()
  }, [query])
  return state
}

async function byName(query: string, near: Near | undefined, signal: AbortSignal): Promise<SearchState> {
  await new Promise((done) => setTimeout(done, DELAY_MS))
  if (signal.aborted) return idle
  try {
    const found = await searchPlaces(query, near, signal)
    return { ...idle, found, message: found.length ? '' : 'No places found.', pinName: found.length ? undefined : query }
  } catch {
    return { ...idle, message: 'Search is not answering. Try again in a moment.' }
  }
}

async function fromLink(link: string, near: Near | undefined, signal: AbortSignal): Promise<SearchState> {
  let read
  try {
    read = readMapsLink(isShortLink(link) ? await resolveLink(link, signal) : link)
  } catch {
    return { ...idle, message: 'That link could not be opened. Try again in a moment.', pinName: '' }
  }
  const text = splitLinkText(read.name)
  if (read.at) {
    const place = { name: text.name || 'Pinned place', ...read.at, address: text.address, category: 'other', url: link, notes: '' } as const
    return { ...idle, found: [place] }
  }
  if (!text.name) return { ...idle, message: 'That link has no location the app can read.', pinName: '' }
  const firstMatch = async (queries: string[]) => {
    for (const query of queries) {
      const found = await searchPlaces(query, near, signal)
      if (found.length) return found
    }
    return []
  }
  try {
    const [spots, named] = await Promise.all([firstMatch(text.addressSearches), firstMatch(text.nameSearches)])
    // The shared street address leads, under the shared name; matches by name follow.
    const spot = spots.slice(0, 1).map((p) => ({ ...p, name: text.name, address: text.address, category: named[0]?.name === text.name ? named[0].category : p.category }))
    const found = [...spot, ...named.filter((n) => !findSaved(spot.map((s) => ({ ...s, id: '' })), n))].map((p) => ({ ...p, url: link }))
    if (found.length) return { ...idle, found }
  } catch {
    return { ...idle, message: 'Search is not answering. Try again in a moment.', pinName: text.name }
  }
  return { ...idle, message: `No match for “${read.name}”.`, pinName: text.name }
}
