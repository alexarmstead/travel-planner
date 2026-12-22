import type { About } from '../../lib/about'
import { findMapsLink } from '../../lib/mapsLink'
import { directionsUrl, googleMapsUrl, streetViewUrl } from '../../lib/results'
import type { Place } from '../../lib/types'
import { Icon, type IconName } from '../Icons'

/** The place's own page, unless the link is only how it came from Google Maps. */
export const ownLink = (url: string) => (/^https?:\/\//i.test(url) && !findMapsLink(url) ? url : '')

/** What one does with a place, as a row of buttons like those in a maps app. */
export function PlaceActions({ place, about }: { place: Place; about?: About }) {
  const website = ownLink(place.url) || about?.website
  return (
    <nav aria-label="Actions" className="actions">
      <Action icon="route" label="Directions" href={directionsUrl(place)} main />
      <Action icon="pin" label="Google Maps" href={about?.mapsUrl || googleMapsUrl(place)} />
      {about?.phone && <Action icon="phone" label="Call" href={`tel:${(about.dial || about.phone).replace(/[^\d+]/g, '')}`} />}
      {website && <Action icon="globe" label="Website" href={website} />}
      <Action icon="walk" label="Street View" href={streetViewUrl(place)} />
    </nav>
  )
}

function Action({ icon, label, href, main }: { icon: IconName; label: string; href: string; main?: boolean }) {
  const tel = href.startsWith('tel:')
  return (
    <a
      className={`flex min-h-16 min-w-22 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 text-xs font-medium whitespace-nowrap ${main ? 'bg-accent text-on-accent' : 'bg-line/45 text-ink hover:bg-line/80'}`}
      href={href}
      {...(tel ? {} : { target: '_blank', rel: 'noreferrer' })}
    >
      <Icon name={icon} className="size-5.5" />
      <span translate={label === 'Google Maps' ? 'no' : undefined}>{label}</span>
    </a>
  )
}
