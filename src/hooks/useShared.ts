import { useCallback, useEffect, useRef, useState } from 'react'
import { placesFromLink } from '../data/links'
import { collectShared, type SharedLink } from '../data/worker'
import { isNear } from '../lib/near'
import type { PlaceFields } from '../lib/types'
import type { Planner } from './usePlanner'

const POLL_MS = 60_000

export interface Waiting extends SharedLink {
  text: string
  place?: PlaceFields
}

/**
 * Collects places this person shared from Google Maps. One that clearly belongs to this trip is saved
 * at once; the rest wait in the Places list for a decision.
 */
export function useShared(plan: Planner, onlyTrip: boolean, idle: boolean) {
  const [links, setLinks] = useState<SharedLink[]>([])
  const [waiting, setWaiting] = useState<Waiting[]>([])
  const handled = useRef(new Set<string>())
  const latest = useRef({ plan, idle })
  latest.current = { plan, idle }

  const collect = useCallback(async (done: string[] = []) => {
    if (document.hidden || latest.current.plan.offline) return
    // Until the Worker has its database there is simply nothing to collect.
    const items = await collectShared(done).catch(() => undefined)
    if (items) setLinks(items.filter((i) => !handled.current.has(i.id)))
  }, [])

  useEffect(() => {
    if (plan.offline) return
    collect()
    const again = () => void collect()
    const timer = setInterval(again, POLL_MS)
    document.addEventListener('visibilitychange', again)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', again)
    }
  }, [collect, plan.offline])

  const settle = useCallback(
    (id: string) => {
      handled.current.add(id)
      setWaiting((list) => list.filter((w) => w.id !== id))
      void collect([id])
    },
    [collect],
  )
  const save = async (shared: SharedLink, place: PlaceFields): Promise<boolean> => {
    handled.current.add(shared.id)
    try {
      const id = await latest.current.plan.addShared(shared.id, place)
      settle(shared.id)
      if (latest.current.idle) latest.current.plan.selectPlace(id, 'list')
      return true
    } catch {
      handled.current.delete(shared.id)
      return false
    }
  }

  const { near, loaded } = plan
  const linkKey = links.map((l) => l.id).join()
  const nearKey = near && `${near.lat.toFixed(1)} ${near.lng.toFixed(1)}`
  useEffect(() => {
    if (!loaded) return
    const abort = new AbortController()
    const sort = async () => {
      const undecided: Waiting[] = []
      for (const shared of links) {
        if (handled.current.has(shared.id)) continue
        const result = await placesFromLink(shared.url, shared.link, near, abort.signal).catch(() => undefined)
        if (abort.signal.aborted) return
        const place = result?.found[0]
        const belongs = place && result.exact && (onlyTrip || isNear(place, near))
        if (!belongs || !(await save(shared, place))) undecided.push({ ...shared, text: result?.text || shared.link, place })
      }
      if (!abort.signal.aborted) setWaiting(undecided)
    }
    void sort()
    return () => abort.abort()
  }, [loaded, linkKey, nearKey, onlyTrip])

  return { waiting, save, remove: settle }
}

export type Shared = ReturnType<typeof useShared>
