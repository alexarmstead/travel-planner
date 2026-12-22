import { auth } from '../firebase'
import { workerUrl } from '../workerConfig'

async function ask<T>(path: string, body: object, signal?: AbortSignal): Promise<T> {
  const token = await auth.currentUser?.getIdToken()
  const response = await fetch(`${workerUrl}${path}`, {
    method: 'POST',
    signal,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!response.ok) throw new Error(`${path} answered ${response.status}`)
  return (await response.json()) as T
}

/** Where a short Google Maps link leads. */
export const resolveLink = async (url: string, signal: AbortSignal) => (await ask<{ url: string }>('/resolve', { url }, signal)).url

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
