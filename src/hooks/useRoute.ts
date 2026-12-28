import { useSyncExternalStore } from 'react'

export type Route = { page: 'start' } | { page: 'trips' } | { page: 'trip'; id: string } | { page: 'join'; id: string; code: string }

const subscribe = (notify: () => void) => {
  addEventListener('hashchange', notify)
  return () => removeEventListener('hashchange', notify)
}

export function parseRoute(hash: string): Route {
  const [, page, id, code] = hash.split('/')
  if (page === 'trip' && id) return { page: 'trip', id }
  if (page === 'join' && id && code) return { page: 'join', id, code }
  return page === 'trips' ? { page: 'trips' } : { page: 'start' }
}

export const useRoute = () => parseRoute(useSyncExternalStore(subscribe, () => location.hash))

export const tripHref = (id: string) => `#/trip/${id}`
/** The whole address of a trip's link, to send to someone. */
export const joinUrl = (id: string, code: string) => `${location.origin}${import.meta.env.BASE_URL}#/join/${id}/${code}`
