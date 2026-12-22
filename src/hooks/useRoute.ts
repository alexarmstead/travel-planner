import { useSyncExternalStore } from 'react'

export type Route = { page: 'start' } | { page: 'trips' } | { page: 'trip'; id: string }

const subscribe = (notify: () => void) => {
  addEventListener('hashchange', notify)
  return () => removeEventListener('hashchange', notify)
}

export function parseRoute(hash: string): Route {
  const [, page, id] = hash.split('/')
  if (page === 'trip' && id) return { page: 'trip', id }
  return page === 'trips' ? { page: 'trips' } : { page: 'start' }
}

export const useRoute = () => parseRoute(useSyncExternalStore(subscribe, () => location.hash))

export const tripHref = (id: string) => `#/trip/${id}`
