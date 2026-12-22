import { useEffect, useState } from 'react'
import { placesFromLink } from '../data/links'
import { searchPlaces } from '../data/search'
import { resolveLink } from '../data/worker'
import { findMapsLink, isShortLink } from '../lib/mapsLink'
import type { Near } from '../lib/near'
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
  let url = link
  try {
    if (isShortLink(link)) url = await resolveLink(link, signal)
  } catch {
    return { ...idle, message: 'That link could not be opened. Try again in a moment.', pinName: '' }
  }
  try {
    const { found, text } = await placesFromLink(url, link, near, signal)
    if (found.length) return { ...idle, found }
    if (!text) return { ...idle, message: 'That link has no location the app can read.', pinName: '' }
    return { ...idle, message: `No match for “${text}”.`, pinName: text.split(',')[0] }
  } catch {
    return { ...idle, message: 'Search is not answering. Try again in a moment.', pinName: '' }
  }
}
