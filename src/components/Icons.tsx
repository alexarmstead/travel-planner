import type { Category } from '../lib/types'

const paths = {
  calendar: 'M4 9.5h16M8 3v4M16 3v4M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z',
  bookmark: 'M6 4h12v16l-6-4.5L6 20z',
  archive: 'M4 5h16v4H4zM5.5 9v10h13V9M10 13h4',
  coins: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM15 9.3C15 8 13.7 7.3 12 7.3S9 8 9 9.5s1.3 2 3 2.5 3 1 3 2.5-1.3 2.2-3 2.2-3-.7-3-2.2M12 5.7v1.6M12 16.7v1.6',
  book: 'M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5zM12 6.5v13',
  spark: 'M11 4l1.9 5.6L18.5 11.5l-5.6 1.9L11 19l-1.9-5.6L3.5 11.5l5.6-1.9zM19 3.5v4M17 5.5h4',
  car: 'M5 16.5H3v-3.6l2.2-.9L8 7.5h6.5l3 4.5 3.5 1v3.5h-2M9.5 16.5h5M7.2 14.7a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6zM16.8 14.7a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6zM5.5 12h12M11.5 7.5V12',
  walk: 'M13 4.5h.01M10 21l2-6-2.5-2.5.8-4.5L7 10v3M10.3 8l2.2-.3 2 3 2.5.8M12 15l2.5 2 1 4',
  pin: 'M12 21c4.5-5 7-8.3 7-11.5a7 7 0 0 0-14 0C5 12.7 7.5 16 12 21zM12 7a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
  route: 'M12 3l9 9-9 9-9-9zM9.5 14v-2.5h5M12.7 9.5l2 2-2 2',
  home: 'M3.5 11.5L12 4l8.5 7.5M6 9.5V20h12V9.5M10 20v-5.5h4V20',
  phone: 'M7 4h3l1.5 4-2 1.5a11 11 0 0 0 5 5l1.5-2 4 1.5v3a2 2 0 0 1-2 2A15 15 0 0 1 5 6a2 2 0 0 1 2-2z',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3.5 6 3.5 9s-.5 6-3.5 9c-3-3-3.5-6-3.5-9s.5-6 3.5-9z',
  paste: 'M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 3.5h6v3.5H9z',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3.5 2',
  send: 'M12 19V5M6 11l6-6 6 6',
  note: 'M5 4h14v11l-5 5H5zM14 20v-5h5M8.5 8.5h7M8.5 12h4',
  views: 'M4 5h16v5H4zM4 14h16v5H4z',
  filter: 'M4 6h16M7 12h10M10 18h4',
  chevron: 'M9 5l7 7-7 7',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  more: 'M6 12h.01M12 12h.01M18 12h.01',
  back: 'M15 5l-7 7 7 7',
  plus: 'M12 5v14M5 12h14',
  clear: 'M6 6l12 12M18 6L6 18',
  edit: 'M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5',
  booked: 'M5 6h14v14H5zM5 10h14M9 4v3M15 4v3M9.3 15.2l2 2 3.6-4.2',
  paid: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM14.6 9.6c-.4-1-1.300-1.600-2.600-1.600-1.500 0-2.500.800-2.500 2s1 1.700 2.500 2 2.600.900 2.600 2.100-1.100 2-2.600 2c-1.400 0-2.300-.600-2.700-1.700M12 6.300V8M12 16.100v1.600',
  grip: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01',
  map: 'M9 4.5L3.5 6.5v13L9 17.5l6 2 5.5-2v-13L15 6.5zM9 4.5v13M15 6.5v13',
}

export type IconName = keyof typeof paths

export function Icon({ name, className = name === 'edit' ? 'size-4' : 'size-6' }: { name: IconName; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth={name === 'more' || name === 'grip' ? 3.2 : 1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={paths[name]} />
    </svg>
  )
}

/** Closed and solid when locked in, open and hollow when tentative. */
export function LockIcon({ locked, className = 'size-5' }: { locked: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none" aria-hidden>
      <path d={locked ? 'M8 11V7.5a4 4 0 0 1 8 0V11' : 'M8 11V6.5a4 4 0 0 1 7.6-1.7'} />
      <rect x="5" y="11" width="14" height="10" rx="2" fill={locked ? 'currentColor' : 'none'} />
    </svg>
  )
}

const compass = 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM15.5 8.5l-2 5-5 2 2-5z'
const kindPaths: Record<Category, string> = {
  activity: compass,
  sight: compass,
  winery: 'M8 3h8l.5 5a4.5 4.5 0 0 1-9 0zM12 12.5v8M8.5 20.5h7M7.6 7.5h8.8',
  food: 'M7 3v7M4.5 3v4.5a2.5 2.5 0 0 0 5 0V3M7 10v11M17 21v-7M17 14h-2.5c0-5 .5-9 2.5-11z',
  cocktails: 'M4.5 5h15L12 13zM12 13v7.5M8.5 20.5h7M15 5l2-2.5',
  stay: 'M3 19V6M3 16h18v3M21 16v-3a3 3 0 0 0-3-3h-7v6M7 9.5a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6z',
  transport: 'M3 13l18-8-5 15-4-6zM12 14l9-9',
  other: 'M12 21c4.5-5 7-8.3 7-11.5a7 7 0 0 0-14 0C5 12.7 7.5 16 12 21zM12 7a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
}
/** What kind of place it is, as a small drawing. */
export function KindIcon({ kind, className = 'size-5' }: { kind: Category; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={kindPaths[kind] ?? kindPaths.other} />
    </svg>
  )
}

/** Home's pin on the map. */
export const homeSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths.home}"/></svg>`

/** The same drawing for the map's pins, which are made without React. */
export const kindSvg = (kind: Category) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${kindPaths[kind] ?? kindPaths.other}"/></svg>`
