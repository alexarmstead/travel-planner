import { useCallback, useEffect, useRef, useState } from 'react'
import { placesFromLink, type LinkPlaces } from '../data/links'
import { placesFromPage } from '../data/pages'
import { searchPlaces } from '../data/search'
import { collectShared, resolveLink, type SharedLink } from '../data/worker'
import { findMapsLink, isShortLink, readMapsLink } from '../lib/mapsLink'
import { isNear, type Near } from '../lib/near'
import { nameFromUrl } from '../lib/pageName'
import { unscheduled } from '../lib/pins'
import { readQuick } from '../lib/quickText'
import type { Place, PlaceFields } from '../lib/types'
import type { Planner } from './usePlanner'

const POLL_MS = 60_000
/** Waits before looking up again whatever failed; the last one repeats. */
const RETRY_MS = [4_000, 15_000, 60_000]

interface When {
  date: string
  time: string
}
export interface Waiting extends SharedLink {
  text: string
  place?: PlaceFields
  when?: When
}
/** Something just shared, shown on the Plan tab until it has a day. A place without an id is not saved yet. */
export interface Arrival {
  key: string
  place: Place
  when?: When
  /** Set for a booking: opens it to be read in full. */
  read?: () => void
}

/** A shared email or note arrives as an address of this made-up kind. */
const TEXT = 'text:'
const textOf = ({ url }: SharedLink) => (url.startsWith(TEXT) ? url.slice(TEXT.length).trim() : '')
/** What to call it while its place is not known. */
const nameOf = (shared: SharedLink) => {
  const text = textOf(shared)
  if (text) return text.split('\n').find((line) => line.trim())!.trim().slice(0, 80)
  return (findMapsLink(shared.url) ? readMapsLink(shared.url).name : nameFromUrl(shared.url)) || shared.link
}

/**
 * Collects what this person shared from other apps: places, web pages and bookings. A place that clearly belongs to this trip is saved
 * at once; the rest wait in the Places list for a decision.
 */
export function useShared(plan: Planner, onlyTrip: boolean, idle: boolean) {
  const [links, setLinks] = useState<SharedLink[]>([])
  const [waiting, setWaiting] = useState<Waiting[]>([])
  const [arrived, setArrived] = useState<{ id: string; when?: When }[]>([])
  /** Arrivals put aside on the Plan tab. */
  const [passed, setPassed] = useState<string[]>([])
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
  const save = async (shared: SharedLink, place: PlaceFields, announce?: { when?: When }): Promise<string | undefined> => {
    handled.current.add(shared.id)
    try {
      const id = await latest.current.plan.addShared(shared.id, place)
      settle(shared.id)
      const { plan, idle } = latest.current
      if (announce) setArrived((list) => [{ id, when: announce.when }, ...list.filter((a) => a.id !== id)])
      if (!idle) return id
      plan.selectPlace(id, 'list')
      if (announce) plan.setTab('plan')
      return id
    } catch {
      handled.current.delete(shared.id)
      return undefined
    }
  }

  /** Asks for a day. A booking, or whatever has no place, goes to the box that reads links and words. */
  const addToDay = (item: Waiting) => {
    const onAdd = () => settle(item.id)
    const text = textOf(item)
    if (item.place && !text) plan.schedule({ ...item.place, id: '' }, { ...item.when, onAdd })
    else plan.openAdd({ text: text || item.url, onAdd })
  }

  const { near, loaded } = plan
  const linkKey = links.map((l) => l.id).join()
  const nearKey = near && `${near.lat.toFixed(1)} ${near.lng.toFixed(1)}`
  useEffect(() => {
    if (!loaded) return
    const abort = new AbortController()
    let timer = 0
    const understand = async (shared: SharedLink): Promise<LinkPlaces> => {
      const text = textOf(shared)
      const days = latest.current.plan.days
      if (text || !findMapsLink(shared.url)) {
        const result = text ? await fromText(text, days, latest.current.plan.today, near, abort.signal) : await placesFromPage(shared.url, near, abort.signal)
        // A page is read once, unless it told nothing.
        if (result.found.length) known.current.set(shared.id, result)
        return result
      }
      // Google did not always answer the Worker when the place was shared, so ask once more.
      if (isShortLink(shared.url)) shared.url = await resolveLink(shared.url, abort.signal)
      const result = await placesFromLink(shared.url, shared.link, near, abort.signal)
      if (result.exact) known.current.set(shared.id, result)
      return result
    }
    const inTrip = (when?: When) => (when && latest.current.plan.days.includes(when.date) ? when : undefined)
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
        if (belongs && (await save(shared, place, { when: inTrip(result.when) }))) continue
        // The name is in the link itself, so it shows even when the search is not answering.
        undecided.push({ ...shared, text: result?.text || nameOf(shared), place, when: inTrip(result?.when) })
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

  const wanted = new Map(unscheduled(plan.places, plan.allItems).map((p) => [p.id, p]))
  const arrivals: Arrival[] = [
    ...arrived.flatMap(({ id, when }) => (wanted.has(id) ? [{ key: id, place: wanted.get(id)!, when }] : [])),
    // Not surely the right place, but close enough to the trip to ask about.
    ...waiting.flatMap((item) => (item.place && isNear(item.place, plan.near)
      // A booking holds more than a place and a time, so it is read in full before anything is added.
      ? [{ key: item.id, place: { ...item.place, id: '' }, when: item.when, ...(textOf(item) && { read: () => addToDay(item) }) }]
      : [])),
  ].filter((a) => !passed.includes(a.key))
  /** Puts an arrival aside. A saved place stays saved, and one still waiting stays in the Places list. */
  const pass = (key: string) => setPassed((keys) => [...keys, key])
  /** Once it has a day: whatever was waiting is dealt with. */
  const planned = (key: string) => {
    if (waiting.some((w) => w.id === key)) settle(key)
    pass(key)
  }

  return { waiting, arrivals, save, addToDay, planned, pass, remove: settle }
}

/** A booking or a note usually names its place. The rest of it is read once it is added. */
async function fromText(text: string, days: string[], today: string, near: Near | undefined, signal: AbortSignal): Promise<LinkPlaces> {
  const { query, date, time } = readQuick(text, days, today)
  const found = query.length > 2 && query.length < 80 ? await searchPlaces(query, near, signal) : []
  return { text: query.length < 80 ? query : '', found, exact: false, when: date ? { date, time } : undefined }
}

export type Shared = ReturnType<typeof useShared>
