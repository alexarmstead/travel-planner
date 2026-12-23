import { useState, type KeyboardEvent, type PointerEvent } from 'react'
import { formatRange } from '../../lib/dates'
import { countdown } from '../../lib/next'
import { Icon } from '../Icons'
import { DayStrip } from './DayStrip'
import type { LayoutProps } from './layout'
import { NextUp } from './NextUp'
import { NightsStrip } from './NightsStrip'
import { PlanPane } from './PlanPane'
import { SearchBox } from './SearchBox'
import { SearchResults } from './SearchResults'
import { PlanBar, Tabs } from './Toolbar'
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
    if (e.currentTarget.hasPointerCapture(e.pointerId)) move(e.clientX / innerWidth)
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
      <header className="z-20 flex shrink-0 items-center gap-2 border-b border-line bg-ground pt-[calc(var(--safe-top)+0.375rem)] pr-[calc(env(safe-area-inset-right)+0.5rem)] pb-1.5 pl-[calc(env(safe-area-inset-left)+0.25rem)]">
        <a href="#/trips" aria-label="All trips" className="btn btn-quiet w-11 px-0"><Icon name="back" /></a>
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-serif text-2xl leading-tight">{plan.trip.name || 'Untitled trip'}</h1>
          <p className="truncate text-sm text-muted">{[soon, formatRange(plan.trip.startDate, plan.trip.endDate)].filter(Boolean).join(', ')}{plan.viewer && ' · View only'}</p>
        </div>
        <div className="flex w-1/2 max-w-xl"><SearchBox finder={finder} offline={plan.offline} input={searchInput} /></div>
        <button className="btn btn-quiet px-3" onClick={() => plan.setSheet({ kind: 'trip' })}>Details</button>
      </header>
      <div className="relative flex min-h-0 flex-1">
        <section className="flex min-w-0 flex-col pr-2 pl-[env(safe-area-inset-left)]" style={{ width: `${share * 100}%` }}>
          <Tabs plan={plan} onPick={finder.close} className="@container flex shrink-0 items-center overflow-x-auto px-4 [scrollbar-width:none]">
            {!plan.viewer && (
              <button className="btn btn-primary my-1 ml-auto min-w-11 rounded-full px-3" aria-label={plan.addNew.label} disabled={plan.offline} onClick={plan.addNew.open}>
                <span className="@min-[26rem]:hidden"><Icon name="plus" /></span>
                <span className="hidden @min-[26rem]:inline">Add</span>
              </button>
            )}
          </Tabs>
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
          {/* The map stays where it is underneath, so its view is the same on return. */}
          <div className="absolute inset-0" style={showing === 'map' ? undefined : { visibility: 'hidden' }}>{map({ top: 0, bottom: 0, right: 0 })}</div>
          {showing === 'places' && <WaitingPlaces plan={plan} />}
          {!plan.viewer && (
            <div role="group" aria-label="Beside the calendar" className="side-switch">
              <button aria-pressed={showing === 'map'} onClick={() => setSide('map')}>Map</button>
              <button aria-pressed={showing === 'places'} onClick={() => setSide('places')}>Places</button>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
