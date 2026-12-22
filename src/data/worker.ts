import { auth } from '../firebase'
import type { Hours } from '../lib/hours'
import type { About, PageFacts, ReadPlan } from '../lib/about'
import type { BusyEvent, CalendarEvent } from '../lib/gcal'
import type { LatLng, Mode, RouteFields } from '../lib/types'
import { workerUrl } from '../workerConfig'

/** Paths the Worker in Cloudflare does not know yet, because its newest code has not been pasted in. */
const missing = new Set<string>()
const NOT_FOUND = 404

/** Asks a path that only a newer Worker has. Fails with status 404 at once after the first miss. */
async function askNew<T>(path: string, body: object, waitMs: number): Promise<T> {
  if (missing.has(path)) throw Object.assign(new Error(`${path} is not there`), { status: NOT_FOUND })
  return ask<T>(path, body, AbortSignal.timeout(waitMs)).catch((error: { status?: number }) => {
    if (error.status === NOT_FOUND) missing.add(path)
    throw error
  })
}

async function ask<T>(path: string, body: object, signal?: AbortSignal): Promise<T> {
  const token = await auth.currentUser?.getIdToken()
  const response = await fetch(`${workerUrl}${path}`, {
    method: 'POST',
    signal,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!response.ok) throw Object.assign(new Error(`${path} answered ${response.status}`), { status: response.status })
  return (await response.json()) as T
}

/** Where a short Google Maps link leads. */
export const resolveLink = async (url: string, signal: AbortSignal) => (await ask<{ url: string }>('/resolve', { url }, signal)).url

const ROUTE_WAIT_MS = 20_000

export const askRoute = async (from: LatLng, to: LatLng, mode: Mode) =>
  ask<Pick<RouteFields, 'minutes' | 'km' | 'geometry'>>(
    '/route',
    { from: { lat: from.lat, lng: from.lng }, to: { lat: to.lat, lng: to.lng }, mode },
    AbortSignal.timeout(ROUTE_WAIT_MS),
  )

export const googleStatus = async () => (await ask<{ connected: boolean }>('/google/status', {})).connected
/** The address of Google's permission page. */
export const googleStart = async () => (await ask<{ url: string }>('/google/start', {})).url
export const googleDisconnect = () => ask('/google/disconnect', {})
export const googleSync = (trip: { tripId: string; name: string; start: string; end: string; events: CalendarEvent[] }) =>
  ask<{ busy: BusyEvent[]; more: boolean }>('/google/sync', trip, AbortSignal.timeout(60_000))

export interface FoundHours extends Hours {
  key: string
  googleId: string
}
/** Opening hours from Google Maps, for up to 20 places at a time. They are for now, not for keeping. */
export const askHours = async (places: (LatLng & { key: string; name: string; address: string; googleId?: string })[]) =>
  (await ask<{ places: FoundHours[] }>('/hours', { places }, AbortSignal.timeout(30_000))).places

type Asked = LatLng & { name: string; address: string; googleId?: string }
/** What Google Maps says about a place, or null when it does not know it. For now, never for keeping. */
export const askAbout = async ({ name, address, lat, lng, googleId }: Asked) =>
  (await askNew<{ place: About | null }>('/place', { place: { name, address, lat, lng, googleId } }, 20_000)).place
/** Addresses for photos named in an `About`. They work for a short while only. */
export const askPhotos = async (names: string[], width: number) =>
  (await askNew<{ photos: { name: string; url: string }[] }>('/photos', { names, width }, 20_000)).photos
/** What a web page says about itself: a restaurant's own site, a booking page, an event. */
export const askPage = async (url: string) => (await askNew<{ page: PageFacts | null }>('/read', { url }, 20_000)).page
/** Plans found in pasted text, such as a confirmation email. */
export const askPlans = async (text: string, days: string[]) => (await askNew<{ plans: ReadPlan[] }>('/read', { text, days }, 45_000)).plans

export interface RawPick {
  id: string
  date: string
  time: string
  reason: string
}
/** Something the assistant thinks of that is not saved yet. Shown only once the map search finds it. */
export interface RawIdea {
  query: string
  kind?: string
  date?: string
  time?: string
  reason?: string
}
/** Asks the assistant to arrange places over days, or to change its arrangement after feedback. */
export const askSuggestion = (request: object) =>
  ask<{ picks: RawPick[]; moves?: RawPick[]; note?: string; remember?: string[]; ideas?: RawIdea[] }>('/suggest', request, AbortSignal.timeout(45_000))

/** A place shared from Google Maps: the link as shared, and where it leads. */
export interface SharedLink {
  id: string
  link: string
  url: string
}

/** Drops the shared links that are dealt with and returns the ones still waiting. */
export const collectShared = async (done: string[]) => (await ask<{ items: SharedLink[] }>('/inbox', { done })).items

/** Makes the key for this person's iPhone shortcut. The one before it stops working. */
export const makeShortcutKey = async () => (await ask<{ key: string }>('/key', {})).key

export const shortcutAddress = `${workerUrl}/save`
