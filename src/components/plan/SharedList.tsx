import type { PlaceFinder } from '../../hooks/usePlaceFinder'
import type { Shared } from '../../hooks/useShared'

/** Places, pages and bookings shared from other apps that might belong to another trip, or that need a closer look. */
export function SharedList({ shared, finder, offline }: { shared: Shared; finder: PlaceFinder; offline: boolean }) {
  if (shared.waiting.length === 0) return null
  return (
    <section className="pt-3">
      <h2 className="text-sm text-muted">Shared</h2>
      <ul className="mt-1 divide-y divide-line rounded-xl bg-surface">
        {shared.waiting.map((item) => (
          <li key={item.id} className="px-3 pt-2">
            <span className="block break-words">{item.place?.name ?? item.text}</span>
            {item.place?.address && <span className="block text-sm break-words text-muted">{item.place.address}</span>}
            <div className="-mx-3 flex flex-wrap">
              <button className="btn btn-quiet px-3" disabled={offline} onClick={() => shared.addToDay(item)}>Add to day</button>
              {item.place && <button className="btn btn-quiet px-3" disabled={offline} onClick={() => shared.save(item, item.place!)}>Save here</button>}
              <button className="btn btn-quiet px-3" disabled={offline} onClick={() => finder.change(item.link || item.text)}>Look up</button>
              <button className="btn btn-quiet px-3" disabled={offline} onClick={() => shared.remove(item.id)}>Remove</button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
