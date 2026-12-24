import { useAbout } from '../../hooks/useAbout'
import type { Planner } from '../../hooks/usePlanner'
import { hasTwoPlaces } from '../../lib/items'
import { whenText } from '../../lib/whenText'
import type { Place } from '../../lib/types'
import { TextField } from '../Fields'
import { Icon } from '../Icons'
import { PlaceForm } from '../plan/PlaceForm'
import { PlaceHours } from '../plan/PlaceHours'
import { SlotPicker } from '../plan/SlotPicker'
import { Sheet } from '../Sheet'
import { Expect } from './Expect'
import { Fold } from './Fold'
import { PlaceActions } from './PlaceActions'
import { PlaceFacts } from './PlaceFacts'
import { PlaceHero } from './PlaceHero'
import { PlaceMap } from './PlaceMap'

/** A saved place to read about, with its editing tucked away. */
export function PlacePage({ plan, place, onClose }: { plan: Planner; place: Place; onClose: () => void }) {
  const info = useAbout(place, plan.offline, plan.updatePlace)
  const planned = plan.allItems
    .filter((i) => i.placeId === place.id || (hasTwoPlaces(i.type) && i.toPlaceId === place.id))
    .sort((a, b) => `${a.start.date}${a.start.time}`.localeCompare(`${b.start.date}${b.start.time}`))
  const save = (changes: Partial<Place>) => plan.updatePlace(place.id, changes)
  return (
    <Sheet
      title={place.name || 'Place'}
      closeLabel="Done"
      onClose={onClose}
      google={Boolean(info.about || info.hours)}
      hero={<PlaceHero place={place} category={place.category} info={info} />}
    >
      <div className="space-y-5 pt-4">
        <header className="space-y-2">
          <h2 className="font-serif text-3xl leading-tight break-words">{place.name || 'Place'}</h2>
          <PlaceFacts place={place} info={info} onKind={plan.offline ? undefined : (category) => save({ category })} />
          {place.address && <p className="break-words text-muted select-text">{place.address}</p>}
        </header>
        <PlaceActions place={place} about={info.about} />
        {planned.length > 0 ? (
          <div>
            <ul aria-label="On the plan" className="divide-y divide-line border-y border-line">
              {planned.map((item) => (
                <li key={item.id}>
                  <button className="flex min-h-13 w-full items-center gap-3 text-left font-medium" onClick={() => plan.openItem(item)}>
                    <Icon name="calendar" className="size-5 text-accent" />
                    <span className="min-w-0 flex-1">{whenText(item)}</span>
                    <Icon name="chevron" className="size-4 text-muted" />
                  </button>
                </li>
              ))}
            </ul>
            <button className="btn btn-quiet -ml-4" disabled={plan.offline} onClick={() => plan.schedule(place)}>Add another time</button>
          </div>
        ) : !plan.offline && (
          <section aria-label="Add to the plan" className="space-y-3 border-t border-line pt-5">
            <h3 className="font-serif text-xl">Add to the plan</h3>
            <SlotPicker plan={plan} place={place} hours={info.hours} onDone={onClose} />
          </section>
        )}
        <TextField label="Notes" multiline rows={2} value={place.notes} disabled={plan.offline} onSave={(notes) => save({ notes })} />
        <Expect info={info} />
        <PlaceMap about={info.about} />
        <div className="border-b border-line">
          {info.hours && <PlaceHours hours={info.hours} date={plan.today} />}
          <Fold title="Edit details"><PlaceForm place={place} offline={plan.offline} save={save} locate={(address) => plan.moveToAddress(place, address)} /></Fold>
        </div>
      </div>
      <div className="mt-2 -ml-4 flex flex-wrap">
        <button
          className="btn btn-quiet"
          disabled={plan.offline}
          onClick={() => {
            if (!place.archived) onClose()
            plan.archivePlace(place, !place.archived)
          }}
        >
          {place.archived ? 'Restore to Places' : 'Archive'}
        </button>
        <button
          className="btn text-danger"
          disabled={plan.offline}
          onClick={() => {
            onClose()
            plan.removePlace(place)
          }}
        >
          Delete
        </button>
      </div>
    </Sheet>
  )
}
