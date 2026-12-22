import type { About } from '../../lib/about'

/** Google's own map of the place, when the Worker has a browser key for it. */
export function PlaceMap({ about }: { about?: About }) {
  if (!about?.embedKey || !about.googleId) return null
  return (
    <iframe
      title="Google Maps"
      className="mb-5 h-56 w-full rounded-xl border-0 bg-line/40"
      loading="lazy"
      referrerPolicy="strict-origin-when-cross-origin"
      allowFullScreen
      src={`https://www.google.com/maps/embed/v1/place?${new URLSearchParams({ key: about.embedKey, q: `place_id:${about.googleId}` })}`}
    />
  )
}
