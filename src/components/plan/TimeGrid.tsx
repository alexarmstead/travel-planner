import { choiceFor, isHome, wayBack } from '../../lib/travel'
import { useEffect, useRef, type MouseEvent } from 'react'
import { daysFrom } from '../../lib/carry'
import type { Planner } from '../../hooks/usePlanner'
import { dayNumber, formatDay, formatShortWeekday, isWeekend } from '../../lib/dates'
import { isBar, layoutBars, layoutBlocks, visibleDays } from '../../lib/grid'
import { formatTime, toMinutes, toTime } from '../../lib/times'
import { busyText } from './BusyRows'
import { GridItem } from './GridItem'
import { BackTag, HomeDriveBlock, LooseDrives, TravelTag } from './TravelTag'
import { HOUR_PX, LABEL_PX, useGridDrag } from './useGridDrag'
import { useTrayDrag } from './useTrayDrag'
import type { CarryDrive } from './TravelTag'

/** The Day, 3-day and Week views. A week is Monday to Sunday, with the weekend shaded as one. */
export function TimeGrid({ plan }: { plan: Planner }) {
  const scroller = useRef<HTMLDivElement>(null)
  const placing = plan.carry
  const days = placing ? daysFrom(placing.from, placing.count) : visibleDays(plan.days, plan.focusDay, plan.view)
  const grid = useGridDrag(plan, days, scroller)
  const { shown, start, lifted } = grid
  const tray = useTrayDrag(plan)
  // The click that ends carrying a plan or a drive must not add or open anything.
  const ignoreClick = () => grid.ignoreClick() || tray.ignoreClick()
  /** A week runs Monday to Sunday, so it can show days on which the trip has not begun or is over. */
  const outside = (day: string) => !plan.days.includes(day)
  const weekend = (day: string) => (isWeekend(day) && days.length > 1) || undefined
  const bars = layoutBars(shown, days)
  const blocks = days.map((day) => layoutBlocks(shown, day))
  const anyTime = days.map((day) => shown.filter((i) => !isBar(i) && !i.start.time && i.start.date === day))
  const anyRow = Math.max(0, ...bars.map((b) => b.lane + 1)) + 2
  const columns = { gridTemplateColumns: `${LABEL_PX}px repeat(${days.length}, minmax(0, 1fr))` }

  const key = `${days.join()} ${plan.loaded}`
  useEffect(() => {
    const first = Math.min(...blocks.flat().map((b) => b.top), 9 * 60)
    scroller.current?.scrollTo({ top: Math.max(0, (first / 60 - 1) * HOUR_PX) })
    // Only a change of days moves the view, never an edit.
  }, [key])

  /** A tap puts the carried place there; without one it asks what to add. */
  const addOn = (date: string, time?: string) => (placing ? plan.dropCarried(date, time ?? '') : plan.openAdd({ date, time }))
  const addAt = (e: MouseEvent<HTMLElement>, date: string) => {
    if (e.target !== e.currentTarget || plan.offline || ignoreClick()) return
    const minutes = ((e.clientY - e.currentTarget.getBoundingClientRect().top) / HOUR_PX) * 60
    addOn(date, toTime(Math.min(1410, Math.floor(minutes / 30) * 30)))
  }
  const props = { plan, onDrag: start, ignoreClick, lifted }
  // A drive is carried to a time on its own day, or back to the row of plans without a time, where it finds its own.
  const carry: CarryDrive = (e, leg, day) =>
    tray.start(e, isHome(leg.from) ? 'Leave home' : isHome(leg.to) ? 'Home' : `To ${leg.to.name}`, (to, time) => to === day && plan.placeDrive(leg, time))
  const drives = { plan, carry, ignoreClick }

  return (
    <div ref={tray.box} className="flex min-h-0 flex-1 flex-col select-none">
      <div className="grid max-h-1/2 shrink-0 gap-y-0.5 overflow-y-auto border-b border-line pr-2 [scrollbar-gutter:stable]" style={columns}>
        {/* One day alone is already named in the row of days above. */}
        {days.length > 1 && days.map((day, i) => (
          <button
            key={day}
            className={`day-head row-start-1 flex min-h-11 flex-col items-center justify-center leading-tight ${day === plan.day ? 'font-semibold' : ''} ${day === plan.today ? 'text-accent' : ''}`}
            style={{ gridColumn: i + 2 }}
            aria-label={formatDay(day)}
            aria-pressed={day === plan.day}
            data-day={day}
            data-weekend={weekend(day)}
            data-outside={outside(day) || undefined}
            disabled={outside(day)}
            onClick={() => plan.pickDay(day === plan.day ? '' : day)}
          >
            <span className="text-xs">{formatShortWeekday(day)}</span>
            <span className="text-lg tabular-nums">{dayNumber(day)}</span>
          </button>
        ))}
        {bars.map(({ item, from, to, lane }) => (
          <div key={item.id} className="min-w-0 px-px" style={{ gridColumn: `${from + 2} / ${to + 3}`, gridRow: lane + 2 }}>
            <GridItem {...props} item={item} resize={item.type === 'stay' ? 'right' : undefined} />
          </div>
        ))}
        <span className="self-center pl-1 text-xs leading-tight text-muted" style={{ gridColumn: 1, gridRow: anyRow }}>Any time</span>
        {days.map((day, i) => (
          <div
            key={day}
            className="min-h-8 min-w-0 space-y-0.5 border-l border-line px-px pb-1"
            data-drop-day={day}
            data-weekend={weekend(day)}
            style={{ gridColumn: i + 2, gridRow: anyRow }}
            onClick={(e) => e.target === e.currentTarget && !plan.offline && !ignoreClick() && addOn(day)}
          >
            {plan.busyOn(day).filter((b) => !b.time).map((b) => <div key={b.key} className="busy truncate rounded px-1 text-xs" title={busyText(b)}>{busyText(b)}</div>)}
            {anyTime[i].map((item) => (
              // The wrapper keeps each item at its own height instead of the whole cell's.
              <div key={item.id}><GridItem {...props} item={item} /></div>
            ))}
            <LooseDrives {...drives} day={day} blocks={blocks[i]} back={wayBack(plan.travel.legsOn(day))} />
          </div>
        ))}
      </div>
      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-2 [scrollbar-gutter:stable]">
        <div className="relative grid" style={{ ...columns, height: 24 * HOUR_PX }}>
          <div>
            {Array.from({ length: 23 }, (_, h) => (
              <span key={h} className="absolute left-1 -translate-y-1/2 text-xs text-muted" style={{ top: (h + 1) * HOUR_PX }}>
                {formatTime(toTime((h + 1) * 60)).replace(':00', '')}
              </span>
            ))}
          </div>
          {days.map((day, i) => (
            <div key={day} data-slots={day} data-weekend={weekend(day)} data-outside={outside(day) || undefined} className="slots relative min-w-0 border-l border-line" onClick={(e) => addAt(e, day)}>
              {plan.busyOn(day).filter((b) => b.time).map((b) => {
                const top = toMinutes(b.time)
                const length = Math.max(30, (b.endTime ? toMinutes(b.endTime) : top + 60) - top)
                return (
                  <div key={b.key} className="busy pointer-events-none absolute inset-x-0 overflow-hidden rounded px-1 text-xs" style={{ top: (top / 60) * HOUR_PX, height: (length / 60) * HOUR_PX }}>
                    {busyText(b)}
                  </div>
                )
              })}
              {plan.travel.legsOn(day).map((leg) => {
                // The way from home and back is long enough to take its own stretch of the clock; so does a drive put there by hand.
                if (isHome(leg.from) || isHome(leg.to) || (choiceFor(leg).time && leg.item.type === 'stay')) return <HomeDriveBlock key={`drive-${leg.from.id}-${leg.to.id}`} {...drives} leg={leg} day={day} blocks={blocks[i]} />
                const block = leg.edge !== 'back' && blocks[i].find((b) => b.item === leg.item)
                return block && <TravelTag key={leg.item.id} plan={plan} leg={leg} block={block} />
              })}
              {(() => {
                // The day ends at the hotel: under the last plan on the clock, the way back there.
                const back = wayBack(plan.travel.legsOn(day))
                const last = [...blocks[i]].sort((a, b) => b.top + b.height - (a.top + a.height))[0]
                return back && last && !choiceFor(back).time && <BackTag plan={plan} leg={back} block={last} />
              })()}
              {blocks[i].map(({ item, top, height, column, columns: count }) => (
                <div
                  key={item.id}
                  className="absolute p-px"
                  style={{ top: (top / 60) * HOUR_PX, height: (height / 60) * HOUR_PX, left: `${(column / count) * 100}%`, width: `${100 / count}%` }}
                >
                  <GridItem {...props} item={item} resize="bottom" minutes={height} />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
