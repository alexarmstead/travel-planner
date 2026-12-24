import { Fragment, type PointerEvent, type ReactNode } from 'react'
import type { Planner } from '../../hooks/usePlanner'
import { costSum } from '../../lib/costs'
import { daysBetween, formatDay } from '../../lib/dates'
import { itemCategory, itemsOnDay, reservationText } from '../../lib/items'
import { formatMoney } from '../../lib/money'
import { itemNumbers } from '../../lib/pins'
import { formatTime } from '../../lib/times'
import { homeTime, isHome, type Leg } from '../../lib/travel'
import type { Item } from '../../lib/types'
import { formatLength, lengthMinutes } from '../../lib/zones'
import { Icon, KindIcon } from '../Icons'
import { BusyRows } from './BusyRows'
import { LockButton } from './LockButton'
import { Marks } from './Marks'
import { TravelRow } from './TravelRow'
import { useScrollToSelected } from './useScrollToSelected'
import { useTrayDrag, type Drop } from './useTrayDrag'

/** Each day as one line of stops. The numbers on the line are the numbers on the map. */
export function Agenda({ plan, children }: { plan: Planner; children?: ReactNode }) {
  const box = useScrollToSelected(plan.selection)
  // A plan held and carried to another day's heading, or to a day in the strip above, moves there.
  const drag = useTrayDrag(plan)
  const carry: Carry = { start: drag.start, ignoreClick: drag.ignoreClick }
  if (plan.unknown && plan.offline) return <p className="px-4 py-6 text-muted">Connect to the internet to load this trip’s plans.</p>
  return (
    <div
      ref={(el) => {
        box.current = el
        drag.box.current = el
      }}
      className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-8"
    >
      {children}
      {(plan.day ? [plan.day] : plan.days).map((day) => {
        const items = itemsOnDay(plan.items, day)
        const legs = plan.travel.legsOn(day)
        return (
          <section key={day} data-day={day} className="pb-3">
            <div className="sticky top-0 z-10 flex min-h-11 items-center bg-ground">
              <h2 className={`flex-1 font-serif text-xl ${day === plan.today ? 'text-accent' : ''}`}>{formatDay(day)}</h2>
            </div>
            <BusyRows plan={plan} day={day} />
            <ul className="route">
              {legs.filter((l) => isHome(l.from)).map((leg) => <HomeRow key="leave" plan={plan} leg={leg} />)}
              {items.map((item) => {
                const leg = legs.find((l) => l.item === item && l.edge !== 'back')
                return (
                  <Fragment key={item.id}>
                    {leg && <TravelRow plan={plan} leg={leg} />}
                    <Row plan={plan} item={item} day={day} carry={carry} />
                  </Fragment>
                )
              })}
              {legs.filter((l) => l.edge === 'back').map((leg) => <TravelRow key="back" plan={plan} leg={leg} />)}
              {legs.filter((l) => isHome(l.to)).map((leg) => <HomeRow key="home" plan={plan} leg={leg} />)}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

interface Carry {
  start: (e: PointerEvent, label: string, drop: Drop) => void
  ignoreClick: () => boolean
}

/** Home at the start of the first day and the end of the last, with when to leave or when to expect to be back. */
function HomeRow({ plan, leg }: { plan: Planner; leg: Leg }) {
  const at = homeTime(leg, plan.travel.timeOf(leg).minutes)
  const [clock, half] = at ? formatTime(at.time).split(' ') : []
  return (
    <li className="stop text-sm text-muted">
      <span className="when">{clock && <><b>{clock}</b> {half}</>}</span>
      <span className="node"><i data-way><Icon name="home" className="size-4.5" /></i></span>
      <button className="flex min-h-11 min-w-0 flex-1 items-center pl-3 text-left" onClick={() => plan.setSheet({ kind: 'trip' })}>
        {isHome(leg.from) ? 'Leave home' : 'Back home'}
      </button>
    </li>
  )
}

function Row({ plan, item, day, carry }: { plan: Planner; item: Item; day: string; carry: Carry }) {
  const place = plan.placeMap.get(item.placeId)?.name
  const title = plan.titleOf(item)
  const numbers = itemNumbers(item, plan.pins)
  const byRoad = item.type === 'transfer' && !item.end.time && plan.travel.transferText(item)
  const cost = plan.costs.find((c) => c.itemId === item.id && c.amount !== null)
  const price = cost && day === item.start.date && costSum(cost).total
  const details = [untilText(item, day), reservationText(item), byRoad, item.type !== 'stay' && item.type !== 'flight' && place !== title && place, price && formatMoney(price)].filter(Boolean)
  const [clock, half] = day === item.start.date && item.start.time ? formatTime(item.start.time).split(' ') : []
  return (
    <li className="stop" data-cat={itemCategory(item.type)}>
      <span className="when">{clock && <><b>{clock}</b> {half}</>}</span>
      <span className="node">{numbers ? <i>{numbers}</i> : <i data-empty />}</span>
      <div
        className="plan grid-plan @container flex min-w-0 flex-1 items-center rounded-xl"
        data-cat={itemCategory(item.type)}
        data-status={item.status}
        data-selected={plan.selection?.itemId === item.id || undefined}
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={(e) => plan.offline || (e.target as Element).closest('[data-lock]') || carry.start(e, title, (to) => plan.moveToDay(item, to))}
      >
        <button className="flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2 pl-3 text-left" onClick={() => carry.ignoreClick() || plan.openItem(item)}>
          <KindIcon kind={itemCategory(item.type)} className="hidden size-5 opacity-80 @min-[15rem]:block" />
          <span className="min-w-0 flex-1">
            <span className="block leading-snug font-medium break-words">{title}</span>
            {details.length > 0 && <span className="block text-sm leading-snug break-words opacity-85">{details.join(' · ')}</span>}
          </span>
        </button>
        <Marks plan={plan} item={item} />
        <LockButton plan={plan} item={item} />
      </div>
    </li>
  )
}

/** What the time beside the line leaves out: when a plan ends, or which night of a stay it is. */
function untilText(item: Item, day: string): string {
  const { start, end, type } = item
  if (type === 'stay') {
    const nights = Math.max(1, daysBetween(start.date, end.date))
    return nights > 1 ? `Night ${daysBetween(start.date, day) + 1} of ${nights}` : '1 night'
  }
  if (day > start.date || !start.time || !end.time) return timeText({ ...item, start: day > start.date ? start : { ...start, time: '' } }, day)
  const later = daysBetween(start.date, end.date)
  const until = `Until ${formatTime(end.time)}${later ? ` (${later > 0 ? '+' : '−'}${Math.abs(later)} day)` : ''}`
  const minutes = lengthMinutes(start, end)!
  return (type === 'flight' || type === 'transfer') && minutes > 0 ? `${until} · ${formatLength(minutes)}` : until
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
