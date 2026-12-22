import { useEffect, useMemo, useRef, useState } from 'react'
import { busy as busyStore } from '../data/records'
import { myId, myName } from '../data/stamp'
import type { Trip } from '../data/trips'
import { googleDisconnect, googleStart, googleStatus, googleSync } from '../data/worker'
import { toEvents, type BusyFields } from '../lib/gcal'
import { itemTitle } from '../lib/items'
import type { Item, Place } from '../lib/types'

interface Options {
  trip: Trip
  items: Item[]
  placeMap: Map<string, Place>
  busy: (BusyFields & { id: string })[]
  ready: boolean
  offline: boolean
}

const SETTLE_MS = 4000
const AGAIN_MS = 300_000
const NOT_CONNECTED = 409

/**
 * Keeps this person's Google Calendar in step, by itself: the trip's plans go to a calendar of their own,
 * and their other events on the trip's dates come back for everyone on the trip to see.
 */
export function useGoogleSync({ trip, items, placeMap, busy, ready, offline }: Options) {
  /** Undefined until the Worker answers, and for good if it is not set up for Google. */
  const [connected, setConnected] = useState<boolean>()
  const [round, setRound] = useState(0)
  const latestBusy = useRef(busy)
  latestBusy.current = busy

  useEffect(() => {
    if (offline) return
    const check = () => {
      if (document.hidden) return
      googleStatus().then(setConnected, () => setConnected(undefined))
      setRound((n) => n + 1)
    }
    check()
    const timer = setInterval(check, AGAIN_MS)
    document.addEventListener('visibilitychange', check)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [offline])

  const sent = useMemo(
    () => JSON.stringify({ tripId: trip.id, name: trip.name || 'Trip', start: trip.startDate, end: trip.endDate, events: toEvents(items, placeMap, (i) => itemTitle(i, placeMap)) }),
    [trip.id, trip.name, trip.startDate, trip.endDate, items, placeMap],
  )
  useEffect(() => {
    if (!connected || offline || !ready) return
    let open = true
    const run = async () => {
      try {
        for (let call = 0; call < 12 && open; call++) {
          const { busy: events, more } = await googleSync(JSON.parse(sent))
          const mine = latestBusy.current.find((b) => b.id === myId())
          if (open && JSON.stringify(mine?.events ?? []) !== JSON.stringify(events)) await busyStore.put(trip.id, myId(), { name: myName(), events })
          if (!more) break
        }
      } catch (error) {
        if ((error as { status?: number }).status === NOT_CONNECTED) setConnected(false)
      }
    }
    const timer = setTimeout(run, SETTLE_MS)
    return () => {
      open = false
      clearTimeout(timer)
    }
  }, [connected, offline, ready, sent, round])

  return {
    connected,
    /** Opens Google's permission page. The window is opened first, while the tap still counts. */
    connect: async () => {
      const page = window.open('', '_blank')
      try {
        const url = await googleStart()
        if (page) page.location.href = url
        else location.href = url
      } catch {
        page?.close()
      }
    },
    disconnect: async () => {
      await googleDisconnect().catch(() => undefined)
      await busyStore.remove(trip.id, myId()).catch(() => undefined)
      setConnected(false)
    },
  }
}
