import { useEffect, useState } from 'react'
import { planFromQuick, plansFromText } from '../data/pages'
import type { FoundPlan } from '../lib/foundPlans'
import type { Quick } from '../lib/quickText'
import type { Planner } from './usePlanner'

const DELAY_MS = 300

/** The plans in a long pasted text, or in a flight typed in a few words. Undefined while still reading. */
export function usePlanReader(plan: Planner, text: string, flight: Quick | undefined): FoundPlan[] | undefined {
  const key = text || (flight ? JSON.stringify(flight) : '')
  const [read, setRead] = useState<{ key: string; plans: FoundPlan[] }>()
  useEffect(() => {
    if (!key) return
    const abort = new AbortController()
    const { near, places: saved, days, today } = plan
    const timer = setTimeout(() => {
      const reading = flight
        ? planFromQuick(flight, saved, near, abort.signal).then((p) => [p])
        : plansFromText({ text, days, today, saved, near }, abort.signal)
      reading.catch(() => []).then((plans) => abort.signal.aborted || setRead({ key, plans }))
    }, DELAY_MS)
    return () => {
      clearTimeout(timer)
      abort.abort()
    }
  }, [key])
  return key && read?.key === key ? read.plans : undefined
}
