import { useEffect, useRef } from 'react'
import { dayNumber, formatDay, formatShortWeekday } from '../../lib/dates'

/** One day out of the trip, in a row that scrolls sideways. */
export function DayChips({ label, days, value, onChange }: { label: string; days: string[]; value: string; onChange: (day: string) => void }) {
  const row = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const [box, chip] = [row.current, row.current?.querySelector<HTMLElement>('[aria-pressed=true]')]
    if (box && chip) box.scrollLeft = chip.offsetLeft - (box.clientWidth - chip.offsetWidth) / 2
  }, [])
  return (
    <div ref={row} role="group" aria-label={label} className="relative -mx-5 flex gap-1 overflow-x-auto px-5 py-1 [scrollbar-width:none]">
      {days.map((day) => (
        <button key={day} type="button" className="day-chip" aria-label={formatDay(day)} aria-pressed={day === value} onClick={() => onChange(day)}>
          <span className="text-xs opacity-80">{formatShortWeekday(day)}</span>
          <span className="text-lg tabular-nums">{dayNumber(day)}</span>
        </button>
      ))}
    </div>
  )
}
