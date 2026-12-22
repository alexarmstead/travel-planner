import { googleMapsUrl } from '../../lib/results'
import type { PlaceFields } from '../../lib/types'

export function GoogleMapsLink({ place, short, className = '' }: { place: PlaceFields; short?: boolean; className?: string }) {
  return (
    <a className={`btn btn-quiet px-3 ${className}`} href={googleMapsUrl(place)} target="_blank" rel="noreferrer">
      {short ? 'Google Maps' : 'Open in Google Maps'}
    </a>
  )
}
