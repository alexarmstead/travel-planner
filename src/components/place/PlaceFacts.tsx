import type { AboutPlace } from '../../hooks/useAbout'
import { knowsHours } from '../../lib/hours'
import { defaultMinutes, typeForCategory } from '../../lib/items'
import { groupOrder, kindNames, kindOf } from '../../lib/kinds'
import { openForPlan, openNow } from '../../lib/openNow'
import type { Category, Item, Place } from '../../lib/types'
import { formatLength, wallClock, zoneAt } from '../../lib/zones'
import { Icon, KindIcon } from '../Icons'
import { GoogleName } from '../plan/GoogleMapsLink'

/** The kind of place, its rating and price, and whether it is open: now, or when the plan is. */
export function PlaceFacts({ place, info, item, onKind }: { place: Place; info: AboutPlace; item?: Item; onKind?: (kind: Category) => void }) {
  const { about, hours } = info
  const type = typeForCategory(place.category)
  const visit = !item && kindOf(place.category) !== 'other' && type !== 'stay' && type !== 'transfer'
  const open = hours && (item ? openForPlan(hours, item) : openNow(hours, wallClock(Date.now(), zoneAt(place))))
  const warn = item && open && !open.open
  return (
    <div className="space-y-1.5">
      <p className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        {onKind ? (
          <span className="-my-2 flex items-center gap-1.5">
            <span className="kind" data-cat={kindOf(place.category)}><KindIcon kind={place.category} className="size-4.5" /></span>
            <select className="quiet-select font-medium" aria-label="Kind of place" value={kindOf(place.category)} onChange={(e) => onKind(e.target.value as Category)}>
              {groupOrder.map((c) => <option key={c} value={c}>{kindNames[c]}</option>)}
            </select>
          </span>
        ) : (
          <span>{kindNames[kindOf(place.category)]}</span>
        )}
        {about?.kind && about.kind.toLowerCase() !== kindNames[kindOf(place.category)].toLowerCase() && <span className="text-muted">{about.kind}</span>}
        {about?.rating !== undefined && (
          <span>
            <span aria-hidden className="text-accent">★ </span>
            <span className="font-semibold">{about.rating.toFixed(1)}</span>
            {about.ratings !== undefined && <span className="text-muted"> ({about.ratings.toLocaleString('en-US')})</span>}
          </span>
        )}
        {about?.price && <span>{about.price}</span>}
        {visit && <span className="text-muted">~{formatLength(defaultMinutes(type))} visit</span>}
      </p>
      {warn && <OpenLine warn text={open.text} />}
      {(about || (hours && knowsHours(hours))) && (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
          {open && !warn && <OpenLine muted={!open.open} text={open.text} />}
          <GoogleName />
        </div>
      )}
    </div>
  )
}

function OpenLine({ text, warn, muted }: { text: string; warn?: boolean; muted?: boolean }) {
  return (
    <p role={warn ? 'alert' : undefined} className={`flex items-start gap-2 ${warn ? 'tight rounded-lg px-3 py-2.5 font-medium' : ''}`}>
      <Icon name="clock" className="mt-0.5 size-5" />
      <span className={muted ? 'text-muted' : ''}>{text}</span>
    </p>
  )
}
