import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { countdown } from '../../lib/next'
import { Icon } from '../Icons'
import { CarryBar, CarryDays } from './CarryBar'
import { DayStrip } from './DayStrip'
import type { LayoutProps } from './layout'
import { NextUp } from './NextUp'
import { PhoneSheet, type Snap } from './PhoneSheet'
import { PlanPane } from './PlanPane'
import { SearchBox } from './SearchBox'
import { SearchResults } from './SearchResults'
import { showingOnly, Tabs, ViewChoice } from './Toolbar'

const STRIP_PX = 76
const HALF_MIN_PX = 320

/**
 * A phone shows one thing at a time. Each tab has the whole screen; the map is a screen of its own, opened from the
 * button beside the trip's name, with the search box above it and the days below.
 */
export function PhoneLayout({ plan, map, finder, shared, assistant, searchInput }: LayoutProps) {
  const area = useRef<HTMLDivElement>(null)
  const top = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ area: 600, top: 60, right: 0 })
  const [mapWanted, setMapOpen] = useState(false)
  // A place being carried has the calendar to itself.
  const { carry, carried } = plan
  const mapOpen = mapWanted && !carry
  const [snap, setSnap] = useState<Snap>(0)

  useLayoutEffect(() => {
    const measure = () => {
      const { paddingRight } = getComputedStyle(top.current!)
      setSize((old) => ({ area: area.current!.offsetHeight, top: top.current!.offsetHeight || old.top, right: parseFloat(paddingRight) - 12 }))
    }
    measure()
    const watcher = new ResizeObserver(measure)
    watcher.observe(area.current!)
    watcher.observe(top.current!)
    return () => watcher.disconnect()
  }, [])

  // On the map the panel holds the days, and more only while there is more to show: search results, or a picked pin's day.
  const more = finder.active || Boolean(plan.selection)
  const under = Math.max(STRIP_PX, size.area - size.top)
  const half = Math.min(under, Math.max(STRIP_PX, Math.round(size.area * 0.52), HALF_MIN_PX))
  const heights: [number, number, number] = !mapOpen ? [size.area, size.area, size.area] : more ? [STRIP_PX, half, under] : [STRIP_PX, STRIP_PX, STRIP_PX]

  // The keyboard hides the lower half, so results fill the screen while typing and then share it with the map.
  useEffect(() => {
    setSnap(finder.active ? (finder.typing ? 2 : 1) : 0)
  }, [finder.active, finder.typing, finder.picked])
  // A picked pin shows its row under the map.
  useEffect(() => {
    if (plan.selection?.from === 'map') setSnap(1)
  }, [plan.selection])
  // Placing a pin needs the map, and all of it.
  useEffect(() => {
    if (plan.placing === undefined) return
    setMapOpen(true)
    setSnap(0)
  }, [plan.placing])

  // Once a place has landed, the plan is what comes next.
  useEffect(() => {
    if (carried) setMapOpen(false)
  }, [carried?.id])

  const openMap = () => {
    plan.setSelection(undefined)
    setSnap(0)
    setMapOpen(true)
  }
  const closeMap = () => {
    finder.close()
    plan.setPlacing(undefined)
    setMapOpen(false)
  }

  const soon = countdown(plan.trip.startDate, plan.trip.endDate, plan.today)
  const days = plan.tab === 'plan' || plan.tab === 'places'
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div ref={area} className="relative min-h-0 flex-1 overflow-clip">
        {/* What the panel will cover once it has risen, so that results are fitted above it from the first moment. */}
        {map({ top: size.top, bottom: mapOpen ? (more ? half : STRIP_PX) : 0, right: size.right })}
        <div ref={top} className={`absolute inset-x-0 top-0 z-20 gap-2 pr-[max(0.75rem,env(safe-area-inset-right))] pl-[max(0.75rem,env(safe-area-inset-left))] pt-[calc(var(--safe-top)+0.5rem)] pb-2 ${mapOpen ? 'flex' : 'hidden'}`}>
          <button aria-label="Back to the plan" className="grid size-11 shrink-0 place-items-center rounded-full border border-line bg-surface" onClick={closeMap}><Icon name="back" /></button>
          <SearchBox finder={finder} offline={plan.offline} input={searchInput} />
        </div>
        <PhoneSheet
          heights={heights}
          inset={size.right}
          snap={mapOpen ? snap : 2}
          onSnap={setSnap}
          full={!mapOpen}
          header={carry ? <CarryDays plan={plan} /> : !mapOpen && (
            <div className="flex items-center gap-1 pr-3 pb-1.5 pl-1.5">
              <a href="#/trips" aria-label="All trips" className="grid h-11 w-9 shrink-0 place-items-center text-muted"><Icon name="back" /></a>
              <div className="min-w-0 flex-1">
                <h1 className="truncate font-serif text-2xl leading-tight">{plan.trip.name || 'Untitled trip'}</h1>
                {(soon || plan.viewer || showingOnly(plan)) && <p className="truncate text-sm leading-tight text-muted">{[soon, plan.viewer && 'View only', showingOnly(plan)].filter(Boolean).join(' · ')}</p>}
              </div>
              <button className="btn btn-quiet w-11 px-0" aria-label="Map" onClick={openMap}><Icon name="map" /></button>
              <button className="btn btn-quiet w-11 px-0" aria-label="Details" onClick={() => plan.setSheet({ kind: 'trip' })}><Icon name="more" /></button>
              {!plan.viewer && <button className="btn btn-primary w-11 rounded-full px-0" aria-label={plan.addNew.label} disabled={plan.offline} onClick={plan.addNew.open}><Icon name="plus" /></button>}
            </div>
          )}
        >
          {mapOpen && finder.active ? (
            <SearchResults plan={plan} finder={finder} />
          ) : (
            <>
              {!carry && (days || mapOpen) && (
                <div className="flex shrink-0 items-center">
                  <div className="min-w-0 flex-1"><DayStrip plan={plan} /></div>
                  {plan.tab === 'plan' && !mapOpen && <span className="pr-1.5"><ViewChoice plan={plan} /></span>}
                </div>
              )}
              {!carry && plan.tab === 'plan' && !mapOpen && <NextUp plan={plan} />}
              {(!mapOpen || more) && <PlanPane plan={plan} finder={finder} shared={shared} assistant={assistant} />}
              <CarryBar plan={plan} className="pb-[max(0.5rem,env(safe-area-inset-bottom))]" />
            </>
          )}
        </PhoneSheet>
      </div>
      <Tabs
        plan={plan}
        icons
        onPick={closeMap}
        className={`tabs z-10 shrink-0 border-t border-line bg-surface pb-[max(0px,calc(env(safe-area-inset-bottom)-0.5rem))] ${mapOpen || carry ? 'hidden' : 'flex'}`}
      />
    </div>
  )
}
