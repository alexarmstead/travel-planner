import type { PlaceFields } from '../../lib/types'
import { KindIcon } from '../Icons'

/** A place in one or two lines, with its kind as a small drawing. */
export function PlaceLine({ place, note = place.address }: { place: PlaceFields; note?: string }) {
  return (
    <>
      <span className="kind" data-cat={place.category}><KindIcon kind={place.category} /></span>
      <span className="min-w-0 flex-1">
        <span className="block font-medium break-words">{place.name || 'Unnamed place'}</span>
        {note && <span className="block truncate text-sm text-muted">{note}</span>}
      </span>
    </>
  )
}
