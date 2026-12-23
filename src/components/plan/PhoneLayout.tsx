import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { countdown } from '../../lib/next'
import { Icon } from '../Icons'
import { DayStrip } from './DayStrip'
import type { LayoutProps } from './layout'
import { NextUp } from './NextUp'
import { NightsStrip } from './NightsStrip'
import { PhoneSheet, type Snap } from './PhoneSheet'
import { PlanPane } from './PlanPane'
import { SearchBox } from './SearchBox'
import { SearchResults } from './SearchResults'
import { PlanBar, Tabs } from './Toolbar'

const PEEK_PX = 124
const HALF_MIN_PX = 320

export function PhoneLayout({ plan, map, finder, shared, assistant, searchInput }: LayoutProps) {
  const area = useRef<HTMLDivElement>(null)
  const top = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ area: 600, top: 60, right: 0 })
  const [snap, setSnap] = useState<Snap>(1)

  useLayoutEffect(() => {
    const measure = () => {
      const { paddingRight } = getComputedStyle(top.current!)
      setSize({ area: area.current!.offsetHeight, top: top.current!.offsetHeight, right: parseFloat(paddingRight) - 12 })
    }
    measure()
    const watcher = new ResizeObserver(measure)
    watcher.observe(area.current!)
    watcher.observe(top.current!)
    return () => watcher.disconnect()
  }, [])

  const full = Math.max(PEEK_PX, size.area - size.top)
  const heights: [number, number, number] = [PEEK_PX, Math.min(full, Math.max(PEEK_PX, Math.round(size.area * 0.52), HALF_MIN_PX)), full]

  // The keyboard hides the lower half, so results fill the screen while typing and then share it with the map.
  useEffect(() => {
    setSnap(finder.active && finder.typing ? 2 : 1)
  }, [finder.active, finder.typing, finder.picked])

  // Reading and talking need the room; planning needs the map.
  useEffect(() => {
    setSnap(plan.tab === 'plan' || plan.tab === 'places' ? 1 : 2)
  }, [plan.tab])
  // Picking something shows both the map and its row; placing a pin needs the map.
  useEffect(() => {
    if (plan.selection) setSnap(1)
  }, [plan.selection])
  // Dropping needs the days in view.
  useEffect(() => {
    if (plan.dragging) setSnap((s) => (s === 0 ? 1 : s))
  }, [plan.dragging])
  useEffect(() => {
    if (plan.placing !== undefined) setSnap(0)
  }, [plan.placing])

  const soon = countdown(plan.trip.startDate, plan.trip.endDate, plan.today)
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div ref={area} className="relative min-h-0 flex-1 overflow-clip">
        {map({ top: size.top, bottom: heights[Math.min(snap, 1)], right: size.right })}
        <div ref={top} className="absolute inset-x-0 top-0 z-20 flex gap-2 pr-[max(0.75rem,env(safe-area-inset-right))] pl-[max(0.75rem,env(safe-area-inset-left))] pt-[calc(var(--safe-top)+0.5rem)] pb-2">
          <a href="#/trips" aria-label="All trips" className="grid size-11 shrink-0 place-items-center rounded-full border border-line bg-surface"><Icon name="back" /></a>
          <SearchBox finder={finder} offline={plan.offline} input={searchInput} />
        </div>
        <PhoneSheet
          heights={heights}
          inset={size.right}
          snap={snap}
          onSnap={setSnap}
          header={
            <div className="flex items-center gap-2 pr-3 pb-1.5 pl-4">
              <div className="min-w-0 flex-1">
                <h1 className="truncate font-serif text-2xl leading-tight">{plan.trip.name || 'Untitled trip'}</h1>
                {(soon || plan.viewer) && <p className="text-sm leading-tight text-muted">{[soon, plan.viewer && 'View only'].filter(Boolean).join(' · ')}</p>}
              </div>
              <button className="btn btn-quiet w-11 px-0" aria-label="Details" onClick={() => plan.setSheet({ kind: 'trip' })}><Icon name="more" /></button>
              {!plan.viewer && <button className="btn btn-primary w-11 rounded-full px-0" aria-label={plan.addNew.label} disabled={plan.offline} onClick={plan.addNew.open}><Icon name="plus" /></button>}
            </div>
          }
        >
          {finder.active ? (
            <SearchResults plan={plan} finder={finder} />
          ) : (
            <>
              {(plan.tab === 'plan' || plan.tab === 'places') && <DayStrip plan={plan} />}
              {plan.tab === 'plan' && <NightsStrip plan={plan} />}
              {plan.tab === 'plan' && <NextUp plan={plan} />}
              {plan.tab === 'plan' && <PlanBar plan={plan} />}
              <PlanPane plan={plan} finder={finder} shared={shared} assistant={assistant} />
            </>
          )}
        </PhoneSheet>
      </div>
      <Tabs plan={plan} icons onPick={finder.close} className="tabs z-10 flex shrink-0 border-t border-line bg-surface pb-[max(0px,calc(env(safe-area-inset-bottom)-0.5rem))]" />
    </div>
  )
}
