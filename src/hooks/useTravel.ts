import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { legs as legStore } from '../data/records'
import { askRoute } from '../data/worker'
import { decodeLine } from '../lib/polyline'
import { choiceFor, dayLegs, isTight, modeOf, routeId, transferRoutes, travelText, type HomeEnds, type Leg } from '../lib/travel'
import type { Item, LatLng, Mode, Place, RouteFields } from '../lib/types'

interface Options {
  tripId: string
  items: Item[]
  days: string[]
  /** The picked day, or empty for all of them. */
  day: string
  placeMap: Map<string, Place>
  home?: HomeEnds
  routes: Map<string, RouteFields>
  ready: boolean
  offline: boolean
}
interface Way {
  from: LatLng
  to: LatLng
  mode: Mode
}

const BUSY_WAIT_MS = 20_000
const NO_ROUTE = 404
const BUSY = 429
const idOf = ({ from, to, mode }: Way) => routeId(from, to, mode)

/** Travel times and route lines. Whatever is not saved with the trip yet is calculated one by one and saved. */
export function useTravel({ tripId, items, days, day, placeMap, home, routes, ready, offline }: Options) {
  /** Ways that could not be calculated, and whether asking again later might help. */
  const [failed, setFailed] = useState<ReadonlyMap<string, 'never' | 'later'>>(new Map())

  const legs = useMemo(() => new Map(days.map((d) => [d, dayLegs(items, d, placeMap, home)])), [items, days, placeMap, home])
  const waysOn = (d: string): Way[] => [
    ...(legs.get(d) ?? []).map((leg) => ({ from: leg.from, to: leg.to, mode: modeOf(leg) })),
    ...transferRoutes(items.filter((i) => i.start.date === d), placeMap),
  ]
  const missing = useMemo(() => {
    const ways = [...(day ? [day] : []), ...days].flatMap(waysOn)
    return [...new Map(ways.map((w) => [idOf(w), w])).entries()].filter(([id]) => !routes.has(id))
  }, [legs, day, routes])

  const wanted = useRef<[string, Way][]>([])
  wanted.current = ready && !offline ? missing.filter(([id]) => !failed.has(id)) : []
  const asked = useRef(new Set<string>())
  const running = useRef(false)
  const open = useRef(true)

  const run = useCallback(async () => {
    if (running.current) return
    running.current = true
    for (;;) {
      const next = open.current && wanted.current.find(([id]) => !asked.current.has(id))
      if (!next) break
      const [id, { from, to, mode }] = next
      asked.current.add(id)
      try {
        const route = await askRoute(from, to, mode)
        const at = ({ lat, lng }: LatLng) => ({ lat, lng })
        // Shown at once from the local copy, even if saving it for the others fails.
        legStore.put(tripId, id, { from: at(from), to: at(to), mode, ...route }).catch(() => undefined)
      } catch (error) {
        const { status } = error as { status?: number }
        if (status === BUSY) {
          await new Promise((resolve) => setTimeout(resolve, BUSY_WAIT_MS))
          asked.current.delete(id)
        } else {
          setFailed((old) => new Map(old).set(id, status === NO_ROUTE ? 'never' : 'later'))
        }
      }
    }
    running.current = false
  }, [tripId])

  useEffect(() => {
    open.current = true
    return () => void (open.current = false)
  }, [])
  const queue = wanted.current.map(([id]) => id).join()
  useEffect(() => {
    if (queue) void run()
  }, [queue, run])

  // Coming back to the app gives whatever failed for a passing reason another try.
  useEffect(() => {
    const retry = () => {
      if (document.hidden) return
      setFailed((old) => {
        const later = [...old].filter(([, why]) => why === 'later')
        for (const [id] of later) asked.current.delete(id)
        return later.length ? new Map([...old].filter(([, why]) => why === 'never')) : old
      })
    }
    document.addEventListener('visibilitychange', retry)
    addEventListener('online', retry)
    return () => {
      document.removeEventListener('visibilitychange', retry)
      removeEventListener('online', retry)
    }
  }, [])

  const lines = useMemo(() => {
    const ways = [...new Map((day ? [day] : days).flatMap(waysOn).map((w) => [idOf(w), w])).entries()]
    const of = (mode: Mode) =>
      ways.filter(([id, w]) => w.mode === mode && routes.get(id)?.geometry).map(([id]) => decodeLine(routes.get(id)!.geometry))
    return { drive: of('drive'), walk: of('walk') }
  }, [legs, day, routes])

  const timeOf = (leg: Leg) => {
    const mode = modeOf(leg)
    const id = idOf({ ...leg, mode })
    const own = choiceFor(leg).minutes
    const route = routes.get(id)
    const minutes = own ?? route?.minutes
    return {
      mode, own, minutes, route,
      text: travelText(mode, own, route),
      tight: isTight(leg, minutes),
      /** True while there is still hope of an answer. */
      finding: !minutes && !failed.has(id),
    }
  }
  /** How long a transfer takes by road, for one with no times of its own. */
  const transferText = (item: Item) => {
    const [way] = transferRoutes([item], placeMap)
    return way ? travelText(way.mode, null, routes.get(idOf(way))) : ''
  }

  return { legsOn: (d: string) => legs.get(d) ?? [], timeOf, transferText, lines }
}
