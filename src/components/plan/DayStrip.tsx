import { useEffect, useRef } from 'react'
import type { Planner } from '../../hooks/usePlanner'
import { dayNumber, formatDay, formatShortWeekday } from '../../lib/dates'

export function DayStrip({ plan }: { plan: Planner }) {
  const { days, day, today, pickDay } = plan
  const strip = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const [box, chip] = [strip.current, strip.current?.querySelector<HTMLElement>('[aria-pressed=true]')]
    if (box && chip) box.scrollTo({ left: chip.offsetLeft - (box.clientWidth - chip.offsetWidth) / 2, behavior: 'smooth' })
  }, [day])
  const chip = 'flex h-13 min-w-11 shrink-0 flex-col items-center justify-center rounded-xl px-2 leading-tight aria-pressed:bg-accent aria-pressed:text-on-accent'
  return (
    <div ref={strip} role="group" aria-label="Days" className="relative flex shrink-0 gap-1 overflow-x-auto px-4 py-1 [scrollbar-width:none]">
      <button className={`${chip} font-medium`} aria-pressed={!day} onClick={() => pickDay('')}>All</button>
      {days.map((d) => (
        <button key={d} className={chip} aria-label={formatDay(d)} data-drop-day={d} aria-pressed={d === day} onClick={() => pickDay(d)}>
          <span className="text-xs opacity-80">{formatShortWeekday(d)}</span>
          <span className={`text-lg tabular-nums ${d === today ? 'font-bold underline underline-offset-2' : ''}`}>{dayNumber(d)}</span>
        </button>
      ))}
    </div>
  )
}
