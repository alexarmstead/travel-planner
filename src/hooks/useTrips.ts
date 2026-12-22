import { useEffect, useState } from 'react'
import { watchTrips, type TripsSnapshot } from '../data/trips'

export function useTrips(email: string) {
  const [snapshot, setSnapshot] = useState<TripsSnapshot>()
  const [error, setError] = useState<Error>()
  useEffect(() => watchTrips(email, setSnapshot, setError), [email])
  return { snapshot, error }
}
