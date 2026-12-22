import { googleMapsUrl } from '../../lib/results'
import type { PlaceFields } from '../../lib/types'
import { Icon, type IconName } from '../Icons'

/** Google asks that its name stays as written: not translated, restyled or broken over two lines. */
export const GoogleName = () => <span translate="no" className="gmaps">Google Maps</span>

interface PillProps {
  href: string
  icon: IconName
  label?: string
  children: React.ReactNode
}
/** A link as a small pill, with a full-size target around it. */
export function LinkPill({ href, icon, label, children }: PillProps) {
  return (
    <a className="group inline-flex min-h-11 items-center" href={href} target="_blank" rel="noreferrer" aria-label={label}>
      <span className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line pr-3 pl-2 text-sm font-medium whitespace-nowrap text-ink group-hover:bg-line/40">
        <Icon name={icon} className="size-4 text-accent" />
        {children}
      </span>
    </a>
  )
}

/** Opens a place in Google Maps. */
export function GoogleMapsLink({ place, className = '' }: { place: PlaceFields; short?: boolean; className?: string }) {
  return (
    <span className={`inline-flex ${className}`}>
      <LinkPill href={googleMapsUrl(place)} icon="pin"><span translate="no">Google Maps</span></LinkPill>
    </span>
  )
}
