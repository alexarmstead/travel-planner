import { useCallback, useEffect, useRef, useState } from 'react'
import { placesFromLink, type LinkPlaces } from '../data/links'
import { collectShared, resolveLink, type SharedLink } from '../data/worker'
import { isShortLink, readMapsLink, splitLinkText } from '../lib/mapsLink'
import { isNear } from '../lib/near'
import type { PlaceFields } from '../lib/types'
import type { Planner } from './usePlanner'

const POLL_MS = 60_000
/** Waits before looking up again whatever failed; the last one repeats. */
const RETRY_MS = [4_000, 15_000, 60_000]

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
  /** Links already understood, so a change to the trip does not search for them again. */
  const known = useRef(new Map<string, LinkPlaces>())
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
  const save = async (shared: SharedLink, place: PlaceFields): Promise<string | undefined> => {
    handled.current.add(shared.id)
    try {
      const id = await latest.current.plan.addShared(shared.id, place)
      settle(shared.id)
      if (latest.current.idle) latest.current.plan.selectPlace(id, 'list')
      return id
    } catch {
      handled.current.delete(shared.id)
      return undefined
    }
  }

  /** Starts a plan. A place that was found is saved first; otherwise the plan has the shared name and link. */
  const addToDay = async (item: Waiting) => {
    const { place, text, link } = item
    if (place) {
      const id = await save(item, place)
      if (id) latest.current.plan.newItem({ place: { ...place, id } })
      return
    }
    const { name, address } = splitLinkText(text === link ? '' : text)
    plan.newItemFrom({ title: name, notes: [address, link].filter(Boolean).join('\n') }, () => settle(item.id))
  }

  const { near, loaded } = plan
  const linkKey = links.map((l) => l.id).join()
  const nearKey = near && `${near.lat.toFixed(1)} ${near.lng.toFixed(1)}`
  useEffect(() => {
    if (!loaded) return
    const abort = new AbortController()
    let timer = 0
    const understand = async (shared: SharedLink) => {
      // Google did not always answer the Worker when the place was shared, so ask once more.
      if (isShortLink(shared.url)) shared.url = await resolveLink(shared.url, abort.signal)
      const result = await placesFromLink(shared.url, shared.link, near, abort.signal)
      if (result.exact) known.current.set(shared.id, result)
      return result
    }
    const sort = async (attempt: number) => {
      const undecided: Waiting[] = []
      let failed = false
      for (const shared of links) {
        if (handled.current.has(shared.id)) continue
        const result = known.current.get(shared.id) ?? (await understand(shared).catch(() => undefined))
        if (abort.signal.aborted) return
        if (!result) failed = true
        const place = result?.found[0]
        const belongs = place && result?.exact && (onlyTrip || isNear(place, near))
        if (belongs && (await save(shared, place))) continue
        // The name is in the link itself, so it shows even when the search is not answering.
        undecided.push({ ...shared, text: result?.text || readMapsLink(shared.url).name || shared.link, place })
      }
      if (abort.signal.aborted) return
      setWaiting(undecided)
      if (failed) timer = window.setTimeout(() => void sort(attempt + 1), RETRY_MS[Math.min(attempt, RETRY_MS.length - 1)])
    }
    void sort(0)
    return () => {
      abort.abort()
      clearTimeout(timer)
    }
  }, [loaded, linkKey, nearKey, onlyTrip])

  return { waiting, save, addToDay, remove: settle }
}

export type Shared = ReturnType<typeof useShared>
