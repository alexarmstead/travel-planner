import { useEffect, useState } from 'react'
import { resolveLink, searchPlaces } from '../data/search'
import { findMapsLink, isShortLink, nameSearches, readMapsLink } from '../lib/mapsLink'
import type { LatLng, PlaceFields } from '../lib/types'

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
export function useSearch(text: string, near: () => LatLng | undefined): SearchState {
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

async function byName(query: string, near: LatLng | undefined, signal: AbortSignal): Promise<SearchState> {
  await new Promise((done) => setTimeout(done, DELAY_MS))
  if (signal.aborted) return idle
  try {
    const found = await searchPlaces(query, near, signal)
    return { ...idle, found, message: found.length ? '' : 'No places found.', pinName: found.length ? undefined : query }
  } catch {
    return { ...idle, message: 'Search is not answering. Try again in a moment.' }
  }
}

async function fromLink(link: string, near: LatLng | undefined, signal: AbortSignal): Promise<SearchState> {
  let name = ''
  try {
    const read = readMapsLink(isShortLink(link) ? await resolveLink(link, signal) : link)
    name = read.name
    if (read.at) {
      const place = { name: name.split(',')[0] || 'Pinned place', ...read.at, address: '', category: 'other', url: link, notes: '' } as const
      return { ...idle, found: [place] }
    }
    for (const query of nameSearches(name)) {
      const found = await searchPlaces(query, near, signal)
      if (found.length) return { ...idle, found: found.map((p) => ({ ...p, url: link })) }
    }
  } catch {
    // Falls through to placing the pin by hand.
  }
  return { ...idle, message: 'That link has no location the app can read.', pinName: name.split(',')[0] }
}
