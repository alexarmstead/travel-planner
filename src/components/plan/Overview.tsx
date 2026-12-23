import type { ReactNode } from 'react'
import { knownWiki } from '../../data/wiki'
import type { Planner } from '../../hooks/usePlanner'
import { costSum } from '../../lib/costs'
import { formatDay, formatRange } from '../../lib/dates'
import { isHome } from '../../lib/travel'
import { dayRoutes } from '../../lib/dayRoutes'
import { itemCategory, itemsOnDay, reservationText, typeNames } from '../../lib/items'
import { kindNames, kindOf } from '../../lib/kinds'
import { formatMoney } from '../../lib/money'
import { directionsUrl } from '../../lib/results'
import type { Item, Place } from '../../lib/types'
import { KindIcon } from '../Icons'
import { ownLink } from '../place/PlaceActions'
import { timeText } from './Agenda'
import { BusyRows } from './BusyRows'
import { GoogleMapsLink, LinkPill } from './GoogleMapsLink'
import { OverviewTools } from './OverviewTools'

/** The whole trip to read through: every day, every plan, and what is known about each place. */
export function Overview({ plan }: { plan: Planner }) {
  const { trip, days } = plan
  if (plan.unknown && plan.offline) return <p className="px-4 py-6 text-muted">Connect to the internet to load this trip.</p>
  return (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-8 select-text">
      <div className="mx-auto max-w-2xl">
        <header className="pt-2 pb-4">
          <p className="font-serif text-lg">{formatRange(trip.startDate, trip.endDate)}</p>
          {trip.travelerNames.length > 0 && <p className="text-muted">{trip.travelerNames.join(' and ')}</p>}
          {trip.notes && <p className="mt-2 break-words whitespace-pre-line">{trip.notes}</p>}
        </header>
        {days.map((day, i) => <Day key={day} plan={plan} day={day} number={i + 1} />)}
        <OverviewTools plan={plan} />
      </div>
    </div>
  )
}

function Day({ plan, day, number }: { plan: Planner; day: string; number: number }) {
  const items = itemsOnDay(plan.items, day)
  const legs = plan.travel.legsOn(day)
  const routes = dayRoutes(plan.items, day, plan.placeMap)
  return (
    <section aria-label={formatDay(day)} className="border-t border-line pt-5 pb-7">
      <h2 className="font-serif text-2xl">{formatDay(day)} <span className="font-sans text-sm text-muted">Day {number}</span></h2>
      {routes.length > 0 && (
        <p className="flex flex-wrap gap-x-2">
          {routes.map((href, at) => (
            <LinkPill key={at} href={href} icon="route">
              <span>Day in <span translate="no">Google Maps</span>{routes.length > 1 && `, part ${at + 1}`}</span>
            </LinkPill>
          ))}
        </p>
      )}
      <div className="pt-1"><BusyRows plan={plan} day={day} /></div>
      {items.length === 0 && <p className="pt-1 text-muted">Nothing planned</p>}
      {items.map((item) => {
        const leg = legs.find((l) => l.item === item && l.edge !== 'back')
        const text = leg && plan.travel.timeOf(leg).text
        const way = text && leg && isHome(leg.from) ? `${text} from home` : text
        return (
          <div key={item.id}>
            {way && <p className="travel mt-3 ml-1 pl-11 text-sm text-muted">{way}</p>}
            <Entry plan={plan} item={item} day={day} />
          </div>
        )
      })}
      {legs.filter((l) => isHome(l.to)).map((leg) => {
        const text = plan.travel.timeOf(leg).text
        return text && <p key="home" className="travel mt-3 ml-1 pl-11 text-sm text-muted">{text} back home</p>
      })}
    </section>
  )
}

function Entry({ plan, item, day }: { plan: Planner; item: Item; day: string }) {
  const title = plan.titleOf(item)
  const from = plan.placeMap.get(item.placeId)
  const to = plan.placeMap.get(item.toPlaceId)
  const cost = plan.costs.find((c) => c.itemId === item.id && c.amount !== null)
  const price = cost && costSum(cost)
  const category = itemCategory(item.type)
  const state = [typeNames[item.type], reservationText(item), item.status === 'tentative' && 'Tentative'].filter(Boolean)
  // Details are given once, on the day a plan starts.
  const first = day === item.start.date
  return (
    <article className="flex gap-3 pt-4" data-cat={category}>
      <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full bg-(--cat) text-(--on-cat)">
        <KindIcon kind={category} />
      </span>
      <div className="min-w-0 flex-1">
        <button className="block min-h-11 w-full text-left" onClick={() => plan.openItem(item)}>
          <span className="block font-serif text-lg leading-snug break-words">{title}</span>
          <span className="block">{timeText(item, day)}</span>
          <span className="block text-sm text-muted">{state.join(', ')}</span>
        </button>
        {first && (
          <dl className="mt-1.5 space-y-1.5">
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
      </div>
    </article>
  )
}

function PlaceLines({ place, label, showName }: { place: Place; label: string; showName: boolean }) {
  const link = ownLink(place.url)
  // Only what was already read this session: a whole trip is not looked up at once.
  const wiki = knownWiki(place.id)
  return (
    <div>
      {label && <dt className="inline text-muted">{label} </dt>}
      <dd className="inline break-words">
        {[showName && place.name, place.address].filter(Boolean).join(', ') || kindNames[kindOf(place.category)]}
      </dd>
      {place.notes && <dd className="pt-1 break-words whitespace-pre-line">{place.notes}</dd>}
      {wiki && (
        <dd className="pt-1 text-muted">
          {wiki.extract} <a className="whitespace-nowrap underline underline-offset-3" href={wiki.url} target="_blank" rel="noreferrer">Wikipedia</a>
        </dd>
      )}
      <dd className="flex flex-wrap gap-x-2">
        <GoogleMapsLink place={place} />
        <LinkPill href={directionsUrl(place)} icon="route">Directions</LinkPill>
        {link && <LinkPill href={link} icon="globe">Website</LinkPill>}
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
