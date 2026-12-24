import { useAbout } from '../../hooks/useAbout'
import type { Planner } from '../../hooks/usePlanner'
import { hasTwoPlaces, itemCategory, itemsOnDay } from '../../lib/items'
import { directionsUrl } from '../../lib/results'
import type { Item, ItemFields, Place } from '../../lib/types'
import { formatLength, lengthMinutes } from '../../lib/zones'
import { whenText } from '../../lib/whenText'
import { TextField } from '../Fields'
import { Icon } from '../Icons'
import { LinkPill } from '../plan/GoogleMapsLink'
import { Certain, FilledIn, KeyFields, PlaceFieldsOf, RestFields, TitleField, TypeField } from '../plan/itemParts'
import { PlaceHours } from '../plan/PlaceHours'
import { PriceFields } from '../plan/PriceFields'
import { WhenFields } from '../plan/WhenFields'
import { Sheet } from '../Sheet'
import { Expect } from './Expect'
import { Fold } from './Fold'
import { PlaceActions } from './PlaceActions'
import { PlaceFacts } from './PlaceFacts'
import { PlaceHero } from './PlaceHero'
import { PlaceMap } from './PlaceMap'

/** A plan to read: what, when and where, then the few fields that matter. */
export function PlanPage({ plan, item, onClose }: { plan: Planner; item: Item; onClose: () => void }) {
  const { offline } = plan
  const two = hasTwoPlaces(item.type)
  const place = two ? undefined : plan.placeMap.get(item.placeId)
  const [from, to] = [plan.placeMap.get(item.placeId), plan.placeMap.get(item.toPlaceId)]
  const info = useAbout(place, offline, plan.updatePlace)
  const save = (changes: Partial<ItemFields>) => plan.updateItem(item.id, changes)
  const part = { plan, item, save }
  const title = plan.titleOf(item)
  const length = item.type === 'stay' ? null : lengthMinutes(item.start, item.end)
  return (
    <Sheet
      title={title}
      closeLabel="Done"
      onClose={onClose}
      google={Boolean(info.about || info.hours)}
      hero={<PlaceHero place={place} category={itemCategory(item.type)} info={info} />}
    >
      <div className="space-y-5 pt-4">
        <header className="space-y-2">
          <h2 className="font-serif text-3xl leading-tight break-words">{title}</h2>
          <p className="font-medium">
            {whenText(item)}
            {length !== null && <span className={`font-normal whitespace-nowrap ${length > 0 ? 'text-muted' : 'text-danger'}`}> ({length > 0 ? formatLength(length) : 'ends before it starts'})</span>}
          </p>
          {place && <PlaceFacts place={place} info={info} item={item} onKind={plan.offline ? undefined : (category) => plan.updatePlace(place.id, { category })} />}
        </header>
        {place && <PlaceActions place={place} about={info.about} />}
        {place && <PlaceRow place={place} named={place.name !== title} onOpen={() => plan.setSheet({ kind: 'place', id: place.id })} />}
        {item.type === 'transfer' && from && to && <LinkPill href={directionsUrl(to, { from })} icon="route"><span>Directions in <span translate="no">Google Maps</span></span></LinkPill>}
        <Certain {...part} />
        {/* Without a place, the title and the place are what is missing. */}
        {!two && !place && <TitleField {...part} />}
        {(two || (!place && item.type !== 'note')) && <PlaceFieldsOf {...part} />}
        <WhenFields item={item} offline={offline} save={save} />
        <KeyFields {...part} />
        <FilledIn item={item} />
        <TextField label="Notes" multiline rows={2} value={item.notes} disabled={offline} onSave={(notes) => save({ notes })} />
        {item.type !== 'note' && <PriceFields editor={plan.pricing.editorForItem(item)} offline={offline} />}
        <Expect info={info} />
        <PlaceMap about={info.about} />
        <div className="border-b border-line">
          {info.hours && <PlaceHours hours={info.hours} date={item.start.date} />}
          <Fold title="More details">
            <div className="space-y-4">
              {(two || place) && <TitleField {...part} />}
              <TypeField {...part} />
              {(place || item.type === 'note') && <PlaceFieldsOf {...part} />}
              <RestFields {...part} />
            </div>
            <Order plan={plan} item={item} />
          </Fold>
        </div>
      </div>
      <button
        className="btn mt-2 -ml-4 text-danger"
        disabled={offline}
        onClick={() => {
          onClose()
          plan.removeItem(item)
        }}
      >
        Remove
      </button>
    </Sheet>
  )
}

/** Where the plan is, and the notes kept with that place. It leads to the place's own page. */
function PlaceRow({ place, named, onOpen }: { place: Place; named: boolean; onOpen: () => void }) {
  return (
    <button className="flex min-h-13 w-full items-center gap-3 border-y border-line py-2 text-left" onClick={onOpen} aria-label={`Open ${place.name}`}>
      <Icon name="pin" className="size-5 text-accent" />
      <span className="min-w-0 flex-1">
        {(named || !place.address) && <span className="block font-medium break-words">{place.name}</span>}
        {place.address && <span className="block break-words">{place.address}</span>}
        {place.notes && <span className="block text-sm break-words whitespace-pre-line text-muted">{place.notes}</span>}
      </span>
      <Icon name="chevron" className="size-4 text-muted" />
    </button>
  )
}

/** A plan without a time can move up or down its day. */
function Order({ plan, item }: { plan: Planner; item: Item }) {
  const dayItems = itemsOnDay(plan.allItems, item.start.date)
  const at = dayItems.findIndex((i) => i.id === item.id)
  const movable = !item.start.time && item.type !== 'stay'
  const canMove = (step: number) => movable && dayItems[at + step] && dayItems[at + step].type !== 'stay'
  if (!canMove(-1) && !canMove(1)) return null
  return (
    <div className="-mb-3 -ml-4 flex flex-wrap pt-2">
      {canMove(-1) && <button className="btn btn-quiet" disabled={plan.offline} onClick={() => plan.move(item, -1)}>Earlier in the day</button>}
      {canMove(1) && <button className="btn btn-quiet" disabled={plan.offline} onClick={() => plan.move(item, 1)}>Later in the day</button>}
    </div>
  )
}
