import type { LatLng } from './types'

const googleHost = /^(www\.|maps\.)?google\.(com|[a-z]{2}|com?\.[a-z]{2})$/

/** Finds a Google Maps link in pasted text, which can hold a name before the link. */
export function findMapsLink(text: string): string | null {
  for (const [match] of text.matchAll(/https?:\/\/\S+/gi)) {
    if (!URL.canParse(match)) continue
    const { hostname, pathname } = new URL(match)
    if (hostname === 'maps.app.goo.gl' || (hostname === 'goo.gl' && pathname.startsWith('/maps'))) return match
    if (googleHost.test(hostname) && (hostname.startsWith('maps.') || pathname.startsWith('/maps'))) return match
  }
  return null
}

/** Short links carry no location until the Worker expands them. */
export const isShortLink = (link: string) => new URL(link).hostname.endsWith('goo.gl')

const NUMBER = String.raw`(-?\d{1,3}(?:\.\d+)?)`
const pair = new RegExp(String.raw`^\s*${NUMBER}\s*,\s*\+?${NUMBER}\s*$`)

function point(match: RegExpMatchArray | null | undefined): LatLng | null {
  if (!match) return null
  const [lat, lng] = [Number(match[1]), Number(match[2])]
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null
}

/** Reads the pin's own coordinates first, then the map center, and the name either way. */
export function readMapsLink(link: string): { name: string; at: LatLng | null } {
  const url = new URL(link)
  const path = safeDecode(url.pathname)
  const query = url.searchParams.get('q') ?? url.searchParams.get('query') ?? ''
  const named = path.match(/\/maps\/(?:place|search)\/([^/@]+)/)?.[1].replaceAll('+', ' ') ?? query
  const full = safeDecode(link)
  const pinned = [...full.matchAll(new RegExp(`!3d${NUMBER}!4d${NUMBER}`, 'g'))].at(-1)
  const at =
    point(pinned) ??
    point(named.match(pair)) ??
    point(query.match(pair)) ??
    point(full.match(new RegExp(`@${NUMBER},${NUMBER}`)))
  // A dropped pin is named after its coordinates, in decimals or in degrees.
  const isName = !pair.test(named) && !/^\d+°/.test(named)
  return { name: isName ? named.trim() : '', at }
}

function safeDecode(text: string) {
  try {
    return decodeURIComponent(text)
  } catch {
    return text
  }
}

export interface LinkText {
  name: string
  /** Everything after the name, as shared. Empty unless it starts like a street address. */
  address: string
  /** Searches for the spot itself, for places the open map does not know by name. */
  addressSearches: string[]
  nameSearches: string[]
}

/** "Suite 4" or "# 4", which the open map does not know. */
const UNIT = /\s*(?:#|\b(?:suite|ste|unit|apt|floor|fl|room|rm|bldg)\b\.?)\s*#?\s*[\w-]*$/i

/** Splits the "Name, 5 Street, City, State 12345, Country" text that business links carry. */
export function splitLinkText(text: string): LinkText {
  const [name = '', ...rest] = text.split(',').map((p) => p.trim()).filter(Boolean)
  const hasStreet = rest.length > 1 && /\d/.test(rest[0])
  const plain = rest.map((p, i) => (i < 2 ? p.replace(UNIT, '') : p)).filter(Boolean)
  const city = hasStreet ? plain[1] : rest[0]
  const unique = (list: string[]) => [...new Set(list.filter(Boolean))]
  return {
    name,
    address: hasStreet ? rest.join(', ') : '',
    addressSearches: hasStreet ? unique([plain.join(', '), plain.slice(0, 2).join(', ')]) : [],
    nameSearches: unique([[name, ...rest].join(', '), city ? `${name}, ${city}` : '', name]),
  }
}
