import { useEffect, useState } from 'react'
import { watchTrips, type TripsSnapshot } from '../data/trips'

/** A new `attempt` asks the server again. */
export function useTrips(email: string, attempt: number) {
  const [snapshot, setSnapshot] = useState<TripsSnapshot>()
  const [error, setError] = useState<Error>()
  useEffect(() => watchTrips(email, setSnapshot, setError), [email, attempt])
  return { snapshot, error }
}
