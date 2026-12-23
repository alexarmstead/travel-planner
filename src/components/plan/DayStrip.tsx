import { useEffect, useRef } from 'react'
import type { Planner } from '../../hooks/usePlanner'
import { dayNumber, formatDay, formatShortWeekday, isWeekend } from '../../lib/dates'
import { itemCategory, itemsOnDay } from '../../lib/items'

const DOTS = 4

/** The trip's days. The dots under a day are its plans, by kind. */
export function DayStrip({ plan }: { plan: Planner }) {
  const { days, day, today, pickDay } = plan
  const strip = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const [box, chip] = [strip.current, strip.current?.querySelector<HTMLElement>('[aria-pressed=true]')]
    if (box && chip) box.scrollTo({ left: chip.offsetLeft - (box.clientWidth - chip.offsetWidth) / 2, behavior: 'smooth' })
  }, [day])
  const chip = 'flex h-15 min-w-12 shrink-0 flex-col items-center justify-center rounded-xl px-2 leading-tight aria-pressed:bg-accent aria-pressed:text-on-accent'
  return (
    <div ref={strip} role="group" aria-label="Days" className="relative flex shrink-0 gap-0.5 overflow-x-auto px-3 pb-1 [scrollbar-width:none]">
      <button className={`${chip} font-medium`} aria-pressed={!day} onClick={() => pickDay('')}>All</button>
      {days.map((d) => (
        <button key={d} className={chip} aria-label={formatDay(d)} data-drop-day={d} data-weekend={isWeekend(d) || undefined} aria-pressed={d === day} onClick={() => pickDay(d)}>
          <span className="text-xs opacity-80">{formatShortWeekday(d)}</span>
          <span className={`font-serif text-xl leading-6 tabular-nums ${d === today ? 'underline decoration-2 underline-offset-3' : ''}`}>{dayNumber(d)}</span>
          <span className="flex h-1.5 gap-0.5" aria-hidden>
            {itemsOnDay(plan.items, d).filter((i) => i.type !== 'stay').slice(0, DOTS).map((i) => <i key={i.id} className="size-1.5 rounded-full bg-(--cat)" data-cat={itemCategory(i.type)} />)}
          </span>
        </button>
      ))}
    </div>
  )
}
