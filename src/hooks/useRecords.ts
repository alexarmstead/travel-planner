import { useEffect, useMemo, useRef, useState } from 'react'
import { assistant as assistantStore, bookings as bookingStore, busy as busyStore, costs as costStore, home as homeStore, items as itemStore, legs as legStore, moveBookings, places as placeStore } from '../data/records'
import type { AssistantMemory } from '../lib/memory'
import type { BusyFields } from '../lib/gcal'
import { HOME_ID } from '../lib/travel'
import type { BookingFields, Cost, HomeFields, Item, Place, RouteFields } from '../lib/types'

const noSessions: (AssistantMemory & { id: string })[] = []
const noBusy: (BusyFields & { id: string })[] = []

interface Loaded<T> {
  records: T[]
  fromCache: boolean
}
type Watch<T> = (tripId: string, onData: (records: T[], fromCache: boolean) => void, onError: () => void) => () => void

/** `wanted` is false for what this person may not read: asking would be refused, and a refusal reads as a lost trip. */
function useWatched<T>(watch: Watch<T>, tripId: string, onLost: () => void, wanted = true) {
  const [loaded, setLoaded] = useState<Loaded<T>>()
  useEffect(() => {
    if (wanted) return watch(tripId, (records, fromCache) => setLoaded({ records, fromCache }), onLost)
    setLoaded({ records: [], fromCache: false })
  }, [watch, tripId, onLost, wanted])
  return loaded
}

/**
 * Every record of a trip, live. Loading them all is what makes each day readable offline.
 * `onLost` runs when this account can no longer read them: the trip was deleted or is no longer shared.
 */
export function useRecords(tripId: string, hiddenId: string | undefined, onLost: () => void, viewer = false) {
  const places = useWatched<Place>(placeStore.watch, tripId, onLost)
  const items = useWatched<Item>(itemStore.watch, tripId, onLost)
  const bookings = useWatched<BookingFields & { id: string }>(bookingStore.watch, tripId, onLost, !viewer)
  const costs = useWatched<Cost>(costStore.watch, tripId, onLost, !viewer)
  const legs = useWatched<RouteFields & { id: string }>(legStore.watch, tripId, onLost)
  const busy = useWatched<BusyFields & { id: string }>(busyStore.watch, tripId, onLost, !viewer)
  const kept = useWatched<AssistantMemory & { id: string }>(assistantStore.watch, tripId, onLost, !viewer)
  const homes = useWatched<HomeFields & { id: string }>(homeStore.watch, tripId, onLost)
  const home = useMemo(() => homes?.records.find((r) => r.id === HOME_ID), [homes])
  const plan = useMemo(() => {
    const shown = <T extends { id: string }>(loaded?: Loaded<T>) => loaded?.records.filter((r) => r.id !== hiddenId) ?? []
    const list = shown(places)
    // Booking numbers are for the people who made the bookings. One still in the plan itself is from an older version, and newer than any beside it.
    const numbers = new Map(bookings?.records.map((b) => [b.id, b.confirmation]))
    const itemList = shown(items).map((i) => ({ ...i, confirmation: viewer ? '' : i.confirmation || numbers.get(i.id) || '' }))
    return {
      // An archived place is in no list, but a plan made there before still finds it.
      places: list.filter((p) => !p.archived),
      archivedPlaces: list.filter((p) => p.archived),
      placeMap: new Map(list.map((p) => [p.id, p])),
      items: itemList,
      itemMap: new Map(itemList.map((i) => [i.id, i])),
      loaded: Boolean(places && items && bookings),
      // An empty cache says nothing about the server.
      unknown: Boolean(items?.fromCache && items.records.length === 0),
    }
  }, [places, items, bookings, hiddenId, viewer])
  const moving = useRef(false)
  useEffect(() => {
    if (viewer || moving.current || !items || items.fromCache) return
    const old = items.records.filter((i) => i.confirmation)
    if (!old.length) return
    moving.current = true
    // Whatever does not move now moves the next time the trip opens.
    moveBookings(tripId, old).then(() => (moving.current = false), () => undefined)
  }, [items, tripId, viewer])
  // A deleted plan takes its price along, and Undo brings both back.
  const costList = useMemo(
    () => (items && costs?.records.filter((c) => c.id !== hiddenId && (!c.itemId || c.itemId !== hiddenId))) || [],
    [items, costs, hiddenId],
  )
  const routes = useMemo(() => new Map(legs?.records.map((r) => [r.id, r])), [legs])
  return { ...plan, home, costs: costList, costsLoaded: Boolean(items && costs), busy: busy?.records ?? noBusy, memory: kept?.records.find((r) => r.id === 'memory'), sessions: kept?.records ?? noSessions, routes, routesReady: Boolean(legs && !legs.fromCache) }
}
