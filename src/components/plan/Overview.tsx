import type { ReactNode } from 'react'
import type { Planner } from '../../hooks/usePlanner'
import { costSum } from '../../lib/costs'
import { formatDay, formatRange } from '../../lib/dates'
import { itemsOnDay, reservationText, typeNames } from '../../lib/items'
import { kindNames } from '../../lib/kinds'
import { findMapsLink } from '../../lib/mapsLink'
import { formatMoney } from '../../lib/money'
import type { Item, Place } from '../../lib/types'
import { timeText } from './Agenda'
import { BusyRows } from './BusyRows'
import { GoogleMapsLink } from './GoogleMapsLink'
import { OverviewTools } from './OverviewTools'

/** The whole trip to read through: every day, every plan, and what is known about each place. */
export function Overview({ plan }: { plan: Planner }) {
  const { trip, days } = plan
  if (plan.unknown && plan.offline) return <p className="px-4 py-6 text-muted">Connect to the internet to load this trip.</p>
  return (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-8 select-text">
      <header className="pt-2">
        <p className="text-muted">{[formatRange(trip.startDate, trip.endDate), trip.travelerNames.join(' and ')].filter(Boolean).join(' · ')}</p>
        {trip.notes && <p className="mt-1 break-words whitespace-pre-line">{trip.notes}</p>}
      </header>
      {days.map((day, i) => {
        const items = itemsOnDay(plan.items, day)
        const legs = plan.travel.legsOn(day)
        return (
          <section key={day} aria-label={formatDay(day)} className="border-b border-line py-4">
            <h2 className="font-serif text-xl">{formatDay(day)} <span className="font-sans text-sm text-muted">Day {i + 1}</span></h2>
            <div className="pt-1"><BusyRows plan={plan} day={day} /></div>
            {items.length === 0 && <p className="text-muted">Nothing planned</p>}
            {items.map((item) => {
              const leg = legs.find((l) => l.item === item && l.edge !== 'back')
              const way = leg && plan.travel.timeOf(leg).text
              return (
                <div key={item.id}>
                  {way && <p className="pt-2 pl-4 text-sm text-muted">{way}</p>}
                  <Entry plan={plan} item={item} day={day} />
                </div>
              )
            })}
          </section>
        )
      })}
      <OverviewTools plan={plan} />
    </div>
  )
}

function Entry({ plan, item, day }: { plan: Planner; item: Item; day: string }) {
  const title = plan.titleOf(item)
  const from = plan.placeMap.get(item.placeId)
  const to = plan.placeMap.get(item.toPlaceId)
  const cost = plan.costs.find((c) => c.itemId === item.id && c.amount !== null)
  const price = cost && costSum(cost)
  const when = timeText(item, day)
  // Details are given once, on the day a plan starts.
  const first = day === item.start.date
  return (
    <article className="pt-3" data-cat={from?.category}>
      <button className="block w-full text-left" onClick={() => plan.openItem(item)}>
        <span className="block font-medium break-words">{title}</span>
        <span className="block text-sm text-muted">
          {[typeNames[item.type], when, reservationText(item), item.status === 'tentative' && 'Tentative'].filter(Boolean).join(' · ')}
        </span>
      </button>
      {first && (
        <dl className="mt-1 space-y-1 border-l-2 border-line pl-3 text-sm">
          {from && <PlaceLines place={from} label={to ? 'From' : ''} showName={from.name !== title || Boolean(to)} />}
          {to && <PlaceLines place={to} label="To" showName />}
          <Line label="With">{item.provider}</Line>
          <Line label="Flight">{item.flightNumber}</Line>
          <Line label="Room">{item.roomType}</Line>
          <Line label="Included">{item.inclusions}</Line>
          <Line label="Confirmation">{item.confirmation}</Line>
          <Line label="Price">{price && `${formatMoney(price.each)} per person · ${formatMoney(price.total)} total`}</Line>
          <Line label="Notes">{item.notes}</Line>
        </dl>
      )}
    </article>
  )
}

function PlaceLines({ place, label, showName }: { place: Place; label: string; showName: boolean }) {
  const link = /^https?:\/\//i.test(place.url) && !findMapsLink(place.url) ? place.url : ''
  return (
    <div>
      {label && <dt className="inline text-muted">{label} </dt>}
      <dd className="inline break-words">
        {[showName && place.name, place.address].filter(Boolean).join(', ') || kindNames[place.category]}
      </dd>
      {place.notes && <dd className="break-words whitespace-pre-line">{place.notes}</dd>}
      <dd className="-my-1 flex flex-wrap">
        <GoogleMapsLink place={place} short className="-ml-3" />
        {link && <a className="btn btn-quiet px-3" href={link} target="_blank" rel="noreferrer">Website</a>}
      </dd>
    </div>
  )
}

function Line({ label, children }: { label: string; children: ReactNode }) {
  if (!children) return null
  return (
    <div>
      <dt className="inline text-muted">{label} </dt>
      <dd className="inline break-words whitespace-pre-line">{children}</dd>
    </div>
  )
}
