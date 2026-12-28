import { useState, type KeyboardEvent, type PointerEvent } from 'react'
import { countdown } from '../../lib/next'
import { Icon } from '../Icons'
import { CarryBar, CarryDays } from './CarryBar'
import { DayStrip } from './DayStrip'
import type { LayoutProps } from './layout'
import { NextUp } from './NextUp'
import { PlanPane } from './PlanPane'
import { SearchBox } from './SearchBox'
import { SearchResults } from './SearchResults'
import { PlanBar, showingOnly, Tabs } from './Toolbar'
import { WaitingPlaces } from './WaitingPlaces'

const SAVED = 'divider'
const clamp = (share: number) => Math.min(0.75, Math.max(0.3, share))

function savedShare() {
  try {
    return clamp(Number(localStorage.getItem(SAVED)) || 0.5)
  } catch {
    return 0.5
  }
}

/** Plan on the left, map on the right. The divider starts in the middle, on the fold of an open iPhone Duo. */
export function WideLayout({ plan, map, finder, shared, assistant, searchInput }: LayoutProps) {
  const [share, setShare] = useState(savedShare)
  /** What the right half shows beside the calendar: the map, or the saved places still waiting for a day. */
  const [side, setSide] = useState<'map' | 'places'>('map')
  const move = (next: number) => {
    setShare(clamp(next))
    try {
      localStorage.setItem(SAVED, String(clamp(next)))
    } catch {
      // Remembering the divider is only a convenience.
    }
  }
  const onPointerMove = (e: PointerEvent) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) move(e.clientX / e.currentTarget.parentElement!.clientWidth)
  }
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft') move(share - 0.05)
    if (e.key === 'ArrowRight') move(share + 0.05)
  }

  // Search results and a pin being placed need the map.
  const showing = finder.active || plan.placing !== undefined ? 'map' : side
  const soon = countdown(plan.trip.startDate, plan.trip.endDate, plan.today)
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="relative flex min-h-0 flex-1">
        <section className="flex min-w-0 flex-col pr-2 pl-[env(safe-area-inset-left)]" style={{ width: `${share * 100}%` }}>
          {/* The same heading as the closed phone: the trip, its details and the round button that adds. */}
          <div className="flex shrink-0 items-center gap-1 pt-[calc(var(--safe-top)+0.5rem)] pr-1 pb-1.5 pl-1">
            <a href="#/trips" aria-label="All trips" className="btn btn-quiet w-11 shrink-0 px-0"><Icon name="back" /></a>
            <div className="min-w-0 flex-1">
              <h1 className="truncate font-serif text-2xl leading-tight">{plan.trip.name || 'Untitled trip'}</h1>
              {(soon || plan.viewer || showingOnly(plan)) && <p className="truncate text-sm leading-tight text-muted">{[soon, plan.viewer && 'View only', showingOnly(plan)].filter(Boolean).join(' · ')}</p>}
            </div>
            <button className="btn btn-quiet w-11 px-0" aria-label="Details" onClick={() => plan.setSheet({ kind: 'trip' })}><Icon name="more" /></button>
            {!plan.viewer && <button className="btn btn-primary w-11 rounded-full px-0" aria-label={plan.addNew.label} disabled={plan.offline} onClick={plan.addNew.open}><Icon name="plus" /></button>}
          </div>
          {plan.carry ? (
            <>
              <CarryDays plan={plan} />
              <PlanPane plan={plan} finder={finder} shared={shared} assistant={assistant} />
            </>
          ) : finder.active ? (
            <SearchResults plan={plan} finder={finder} />
          ) : (
            <>
              {(plan.tab === 'plan' || plan.tab === 'places') && <DayStrip plan={plan} />}
              {plan.tab === 'plan' && <NextUp plan={plan} />}
              {plan.tab === 'plan' && <PlanBar plan={plan} />}
              <PlanPane plan={plan} finder={finder} shared={shared} assistant={assistant} />
            </>
          )}
        </section>
        <div
          role="separator"
          aria-label="Resize the map"
          aria-orientation="vertical"
          aria-valuenow={Math.round(share * 100)}
          tabIndex={0}
          className="absolute inset-y-0 z-10 grid w-4 -translate-x-1/2 cursor-col-resize touch-none place-items-center bg-ground"
          style={{ left: `${share * 100}%` }}
          onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
          onPointerMove={onPointerMove}
          onKeyDown={onKeyDown}
        >
          <span className="h-10 w-1 rounded-full bg-muted/50" />
        </div>
        <section aria-label={showing === 'map' ? 'Map' : 'Places without a day'} className="relative flex min-w-0 flex-1 flex-col">
          {/* Search sits over the half it searches, as it does over the closed phone's map. */}
          <div className="z-10 flex min-h-(--corner-top) shrink-0 items-start border-b border-line bg-ground pt-[calc(var(--safe-top)+0.375rem)] pr-[max(0.5rem,calc(var(--corner-wide)-4rem))] pb-1.5 pl-3">
            <SearchBox finder={finder} offline={plan.offline} input={searchInput} />
          </div>
          <div className="relative flex min-h-0 flex-1 flex-col">
            {/* The map stays where it is underneath, so its view is the same on return. */}
            <div className="absolute inset-0" style={showing === 'map' ? undefined : { visibility: 'hidden' }}>{map({ top: 0, bottom: 0, right: 0 })}</div>
            {showing === 'places' && <WaitingPlaces plan={plan} />}
            {!plan.viewer && (
              <div role="group" aria-label="Beside the calendar" className="side-switch">
                <button aria-pressed={showing === 'map'} onClick={() => setSide('map')}>Map</button>
                <button aria-label="Places without a day" aria-pressed={showing === 'places'} onClick={() => setSide('places')}>Places</button>
              </div>
            )}
          </div>
          {/* The place to carry waits on this side of the fold, across from the calendar. */}
          <CarryBar plan={plan} className="z-10 pb-[max(0.5rem,env(safe-area-inset-bottom))]" />
        </section>
        {/* The tabs of the closed phone, down the far edge where the right thumb rests. */}
        <Tabs plan={plan} icons onPick={finder.close} className="tabs rail z-10 flex shrink-0 flex-col justify-end border-l border-line bg-surface" />
      </div>
    </div>
  )
}
