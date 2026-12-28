import { useEffect, useState } from 'react'
import { joins, link } from '../data/records'

/** The code of the trip's link, empty without one and undefined until known, and who came by it. */
export function useTripLink(tripId: string) {
  const [code, setCode] = useState<string>()
  const [joined, setJoined] = useState<ReadonlySet<string>>(new Set())
  useEffect(() => link.watch(tripId, (records) => setCode(records.find((r) => r.id === 'view')?.code ?? ''), () => setCode(undefined)), [tripId])
  useEffect(() => joins.watch(tripId, (records) => setJoined(new Set(records.map((r) => r.id))), () => setJoined(new Set())), [tripId])
  return { code, joined }
}
