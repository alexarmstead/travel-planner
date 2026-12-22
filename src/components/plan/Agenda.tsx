import { Fragment } from 'react'
import type { Planner } from '../../hooks/usePlanner'
import { daysBetween, formatDay } from '../../lib/dates'
import { itemCategory, itemsOnDay, reservationText } from '../../lib/items'
import { itemNumbers } from '../../lib/pins'
import { formatTime } from '../../lib/times'
import type { Item } from '../../lib/types'
import { formatLength, lengthMinutes } from '../../lib/zones'
import { Icon } from '../Icons'
import { BusyRows } from './BusyRows'
import { LockButton } from './LockButton'
import { Toolbar } from './Toolbar'
import { TravelRow } from './TravelRow'
import { useScrollToSelected } from './useScrollToSelected'

export function Agenda({ plan }: { plan: Planner }) {
  const box = useScrollToSelected(plan.selection)
  if (plan.unknown && plan.offline) return <p className="px-4 py-6 text-muted">Connect to the internet to load this trip’s plans.</p>
  return (
    <div ref={box} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-6">
      <div className="-mx-4"><Toolbar plan={plan} /></div>
      {(plan.day ? [plan.day] : plan.days).map((day) => (
        <section key={day} data-day={day}>
          <div className="sticky top-0 z-10 flex items-center justify-between bg-ground">
            <h2 className={`font-serif text-xl ${day === plan.today ? 'text-accent' : ''}`}>{formatDay(day)}</h2>
            <button
              className="btn btn-quiet -mr-2.5 w-11 px-0"
              aria-label={`Add to ${formatDay(day)}`}
              disabled={plan.offline}
              onClick={() => plan.newItem({ date: day })}
            >
              <Icon name="plus" />
            </button>
          </div>
          <BusyRows plan={plan} day={day} />
          <ul className="space-y-1.5 pb-2">
            {itemsOnDay(plan.items, day).map((item) => {
              const leg = plan.travel.legsOn(day).find((l) => l.item === item && l.edge !== 'back')
              return (
                <Fragment key={item.id}>
                  {leg && <TravelRow plan={plan} leg={leg} />}
                  <Row plan={plan} item={item} day={day} />
                </Fragment>
              )
            })}
            {plan.travel.legsOn(day).filter((l) => l.edge === 'back').map((leg) => <TravelRow key="back" plan={plan} leg={leg} />)}
          </ul>
        </section>
      ))}
    </div>
  )
}

function Row({ plan, item, day }: { plan: Planner; item: Item; day: string }) {
  const place = plan.placeMap.get(item.placeId)?.name
  const title = plan.titleOf(item)
  const numbers = itemNumbers(item, plan.pins)
  const byRoad = item.type === 'transfer' && !item.end.time && plan.travel.transferText(item)
  const details = [timeText(item, day), reservationText(item), byRoad, item.type !== 'stay' && item.type !== 'flight' && place !== title && place].filter(Boolean)
  return (
    <li
      className="plan flex items-center rounded-xl"
      data-cat={itemCategory(item.type)}
      data-status={item.status}
      data-selected={plan.selection?.itemId === item.id || undefined}
    >
      <button className="flex min-h-13 min-w-0 flex-1 items-center gap-3 py-1.5 pl-3 text-left" onClick={() => plan.openItem(item)}>
        <span className="min-w-0 flex-1">
          <span className="block font-medium break-words">{title}</span>
          {details.length > 0 && <span className="block text-sm break-words">{details.join(' · ')}</span>}
        </span>
        {numbers && <span className="shrink-0 rounded-full border border-current px-2 text-sm tabular-nums">{numbers}</span>}
      </button>
      <LockButton plan={plan} item={item} />
    </li>
  )
}

export function timeText(item: Item, day: string): string {
  const { start, end, type } = item
  if (type === 'stay') {
    const nights = Math.max(1, daysBetween(start.date, end.date))
    const night = nights > 1 ? `Night ${daysBetween(start.date, day) + 1} of ${nights}` : '1 night'
    return day === start.date && start.time ? `${night} · Check-in ${formatTime(start.time)}` : night
  }
  if (day > start.date) return end.time && day === end.date ? `Until ${formatTime(end.time)}` : 'Continues'
  if (!start.time) return ''
  if (!end.time) return formatTime(start.time)
  const later = daysBetween(start.date, end.date)
  const range = `${formatTime(start.time)} – ${formatTime(end.time)}${later ? ` (${later > 0 ? '+' : '−'}${Math.abs(later)} day)` : ''}`
  const minutes = lengthMinutes(start, end)!
  return (type === 'flight' || type === 'transfer') && minutes > 0 ? `${range} · ${formatLength(minutes)}` : range
}
