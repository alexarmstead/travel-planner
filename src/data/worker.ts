import { auth } from '../firebase'
import type { Hours } from '../lib/hours'
import type { BusyEvent, CalendarEvent } from '../lib/gcal'
import type { LatLng, Mode, RouteFields } from '../lib/types'
import { workerUrl } from '../workerConfig'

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

export interface RawPick {
  id: string
  date: string
  time: string
  reason: string
}
/** Asks the assistant to arrange places over days, or to change its arrangement after feedback. */
export const askSuggestion = (request: object) =>
  ask<{ picks: RawPick[]; moves?: RawPick[]; note?: string; remember?: string[] }>('/suggest', request, AbortSignal.timeout(45_000))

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
