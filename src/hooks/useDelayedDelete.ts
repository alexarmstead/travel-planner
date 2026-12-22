import { useCallback, useEffect, useRef, useState } from 'react'
import { deleteTrip, type Trip } from '../data/trips'

const UNDO_MS = 8000

/** Hides a trip at once and deletes it for real when the Undo time runs out. */
export function useDelayedDelete(onError: (error: unknown) => void) {
  const [pending, setPending] = useState<Trip>()
  const current = useRef<{ trip: Trip; timer: number }>(undefined)

  const finish = useCallback(() => {
    if (!current.current) return
    const { trip, timer } = current.current
    clearTimeout(timer)
    current.current = undefined
    setPending(undefined)
    deleteTrip(trip.id).catch(onError)
  }, [onError])

  const remove = (trip: Trip) => {
    finish()
    current.current = { trip, timer: window.setTimeout(finish, UNDO_MS) }
    setPending(trip)
  }

  const undo = () => {
    clearTimeout(current.current?.timer)
    current.current = undefined
    setPending(undefined)
  }

  useEffect(() => {
    addEventListener('pagehide', finish)
    return () => removeEventListener('pagehide', finish)
  }, [finish])

  return { pending, remove, undo }
}
