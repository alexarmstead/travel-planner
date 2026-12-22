import { useEffect, useState } from 'react'
import { findTripArea } from '../data/search'
import type { Near } from '../lib/near'

/** The place a trip is named after. Looked up only while its saved places cannot say where it is. */
export function useTripArea(tripName: string, needed: boolean): Near | undefined {
  const [area, setArea] = useState<{ name: string; near: Near | undefined }>()
  useEffect(() => {
    if (!needed) return
    const abort = new AbortController()
    findTripArea(tripName, abort.signal)
      .then((near) => abort.signal.aborted || setArea({ name: tripName, near }))
      .catch(() => undefined)
    return () => abort.abort()
  }, [tripName, needed])
  return area?.name === tripName ? area.near : undefined
}
