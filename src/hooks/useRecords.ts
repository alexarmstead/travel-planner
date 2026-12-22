import { useEffect, useMemo, useState } from 'react'
import { items as itemStore, places as placeStore } from '../data/records'
import type { Item, Place } from '../lib/types'

interface Loaded<T> {
  records: T[]
  fromCache: boolean
}

/**
 * Every place and plan of a trip, live. Loading them all is what makes each day readable offline.
 * `onLost` runs when this account can no longer read them: the trip was deleted or is no longer shared.
 */
export function useRecords(tripId: string, hiddenId: string | undefined, onLost: () => void) {
  const [places, setPlaces] = useState<Loaded<Place>>()
  const [items, setItems] = useState<Loaded<Item>>()
  useEffect(() => placeStore.watch(tripId, (records, fromCache) => setPlaces({ records, fromCache }), onLost), [tripId, onLost])
  useEffect(() => itemStore.watch(tripId, (records, fromCache) => setItems({ records, fromCache }), onLost), [tripId, onLost])
  return useMemo(() => {
    const shown = <T extends { id: string }>(loaded?: Loaded<T>) => loaded?.records.filter((r) => r.id !== hiddenId) ?? []
    const list = shown(places)
    return {
      places: list,
      placeMap: new Map(list.map((p) => [p.id, p])),
      items: shown(items),
      loaded: Boolean(places && items),
      // An empty cache says nothing about the server.
      unknown: Boolean(items?.fromCache && items.records.length === 0),
    }
  }, [places, items, hiddenId])
}
