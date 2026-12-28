import { lazy, Suspense, useCallback, useRef } from 'react'
import { isViewer, type Trip } from '../data/trips'
import type { Deletion } from '../hooks/useDelayedDelete'
import { SIDE_BY_SIDE, useMedia } from '../hooks/useMedia'
import { useAssistant } from '../hooks/useAssistant'
import { usePlaceFinder } from '../hooks/usePlaceFinder'
import { usePlanner } from '../hooks/usePlanner'
import { useShared } from '../hooks/useShared'
import { useShortcuts } from '../hooks/useShortcuts'
import type { LatLng } from '../lib/types'
import type MapViewType from './plan/MapView'
import { PhoneLayout } from './plan/PhoneLayout'
import { Sheets } from './plan/Sheets'
import { WideLayout } from './plan/WideLayout'

interface Props {
  trip: Trip
  email: string
  /** True when no other trip is coming up, so anything shared must be for this one. */
  onlyTrip: boolean
  offline: boolean
  hiddenId?: string
  onDelete: () => void
  onRemove: (deletion: Deletion) => void
  onError: (error: unknown) => void
  onLost: () => void
  onDone: (text: string, undo: () => void) => void
}

// The map library is large, and the plan has to open without it.
const MapView = lazy((): Promise<{ default: typeof MapViewType }> =>
  import('./plan/MapView').catch(() => ({ default: () => <></> })),
)

export function TripPage({ email, onlyTrip, onDelete, ...options }: Props) {
  const plan = usePlanner({ ...options, viewer: isViewer(options.trip, email) })
  const wide = useMedia(SIDE_BY_SIDE)
  const searchInput = useRef<HTMLInputElement>(null)
  const center = useRef<() => LatLng | undefined>(undefined)
  const onReady = useCallback((get: () => LatLng | undefined) => {
    center.current = get
  }, [])

  const finder = usePlaceFinder(plan, () => center.current?.() ?? plan.near)

  const assistant = useAssistant(plan)
  const shared = useShared(plan, onlyTrip, !plan.sheet && !plan.carry && !finder.text)

  const step = (by: number) => {
    const at = plan.day ? plan.days.indexOf(plan.day) + by : by > 0 ? 0 : plan.days.length - 1
    if (plan.days[at]) plan.pickDay(plan.days[at])
  }
  useShortcuts({
    '/': () => searchInput.current?.focus(),
    n: () => plan.offline || plan.openAdd({ date: plan.day || undefined }),
    t: () => plan.pickDay(plan.days.includes(plan.today) ? plan.today : plan.trip.startDate),
    ArrowLeft: () => (plan.carry ? plan.pageCarry(-1) : step(-1)),
    ArrowRight: () => (plan.carry ? plan.pageCarry(1) : step(1)),
    Escape: () => {
      plan.endCarry()
      plan.setPlacing(undefined)
      plan.setSelection(undefined)
    },
  })

  const Layout = wide ? WideLayout : PhoneLayout
  return (
    <main className="flex min-h-0 flex-1 flex-col">
      <Layout
        plan={plan}
        searchInput={searchInput}
        finder={finder}
        shared={shared}
        assistant={assistant}
        map={(padding) => (
          <Suspense fallback={null}>
            <MapView plan={plan} finder={finder} padding={padding} onReady={onReady} />
          </Suspense>
        )}
      />
      <Sheets plan={plan} email={email} onDelete={onDelete} onError={options.onError} />
    </main>
  )
}
