import type { Category, LatLng, PlaceFields } from './types'

/** What Wikipedia says about a place. */
export interface WikiPage {
  title: string
  url: string
  extract: string
  image?: { src: string; width: number; height: number; page: string }
}
/** A page as Wikipedia's search around a point returns it. */
export interface RawWikiPage {
  title: string
  index?: number
  extract?: string
  fullurl?: string
  pageimage?: string
  thumbnail?: { source: string; width: number; height: number }
}

export const wikiSearchUrl = ({ lat, lng }: LatLng) =>
  `https://en.wikipedia.org/w/api.php?${new URLSearchParams({
    action: 'query', generator: 'geosearch', ggscoord: `${lat}|${lng}`, ggsradius: '1000', ggslimit: '20',
    prop: 'extracts|pageimages|info', exintro: '1', explaintext: '1', exsentences: '3',
    piprop: 'thumbnail|name', pithumbsize: '800', inprop: 'url', format: 'json', origin: '*',
  })}`

const outdoors = ['park', 'state', 'national', 'regional', 'county', 'natural', 'nature', 'reserve', 'preserve', 'recreation', 'area', 'historic', 'historical', 'site', 'monument', 'memorial', 'landmark', 'museum', 'garden', 'gardens', 'beach', 'trail', 'forest', 'building']
/** Words one name may have and the other leave out, by kind. Businesses need nearly the whole name. */
const extra: Partial<Record<Category, string[]>> = {
  activity: outdoors,
  sight: outdoors,
  other: outdoors,
  transport: ['international', 'airport', 'station'],
  stay: ['hotel'],
  food: ['restaurant'],
  winery: ['winery'],
}

const words = (name: string) =>
  name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/\(.*?\)/g, ' ').replace(/,.*$/, '').replace(/&/g, ' and ').replace(/['’]/g, '')
    .split(/[^\p{L}\p{N}]+/u).filter((w) => w && w !== 'the')

const isWithin = (short: string[], long: string[]) => {
  let at = 0
  for (const word of long) if (word === short[at]) at++
  return at === short.length
}

/** True when both names mean the same place: alike, or alike but for a word such as "Park". */
export function sameName(place: string, title: string, category: Category): boolean {
  const [a, b] = [words(place), words(title)]
  if (!a.length || !b.length) return false
  if (a.join(' ') === b.join(' ')) return true
  const core = (list: string[]) => list.filter((w) => !extra[category]?.includes(w))
  return core(a).length > 1 && core(a).join(' ') === core(b).join(' ') && (isWithin(a, b) || isWithin(b, a))
}

/** The page about this very place, or nothing. Something merely nearby never counts. */
export function pickWiki(place: Pick<PlaceFields, 'name' | 'category'>, pages: RawWikiPage[]): WikiPage | undefined {
  const alike = pages
    .filter((p) => p.extract?.trim() && p.fullurl && sameName(place.name, p.title, place.category))
    .sort((a, b) => Number(words(b.title).join() === words(place.name).join()) - Number(words(a.title).join() === words(place.name).join()) || (a.index ?? 0) - (b.index ?? 0))
  const [page] = alike
  if (!page) return undefined
  const { thumbnail, pageimage } = page
  return {
    title: page.title,
    url: page.fullurl!,
    extract: page.extract!.trim(),
    ...(thumbnail && pageimage && {
      image: { src: thumbnail.source, width: thumbnail.width, height: thumbnail.height, page: `https://en.wikipedia.org/wiki/File:${encodeURIComponent(pageimage)}` },
    }),
  }
}
