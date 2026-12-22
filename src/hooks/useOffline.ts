import { useEffect, useState, useSyncExternalStore } from 'react'

const subscribe = (notify: () => void) => {
  addEventListener('online', notify)
  addEventListener('offline', notify)
  return () => {
    removeEventListener('online', notify)
    removeEventListener('offline', notify)
  }
}

const GRACE_MS = 4000

/**
 * The device can report a connection when there is none that works, so data that
 * stays unconfirmed by the server for a few seconds counts as offline too.
 */
export function useOffline(unconfirmed: boolean) {
  const deviceOnline = useSyncExternalStore(subscribe, () => navigator.onLine)
  const [stale, setStale] = useState(false)
  useEffect(() => {
    if (!unconfirmed) return setStale(false)
    const timer = setTimeout(() => setStale(true), GRACE_MS)
    return () => clearTimeout(timer)
  }, [unconfirmed])
  return !deviceOnline || stale
}
