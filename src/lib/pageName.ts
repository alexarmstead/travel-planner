import type { PageFacts } from './about'

/** Sites that list places of others, so the name is in the path and not in the address. */
const listings = /(^|\.)(opentable|resy|exploretock|tock|sevenrooms|yelp|tripadvisor|booking|airbnb|vrbo|expedia|hotels|agoda|eventbrite|ticketmaster|instagram|facebook|cellarpass|viator|getyourguide|alltrails|toasttab|wikipedia|thefork|michelin|timeout|eater|google|recreation|hipcamp|yelp)\.[a-z.]+$/
/** Path parts that say where a page sits, not what it is about. */
const steps = /^(r|e|biz|v|c|p|us|en|gb|uk|en-us|en-gb|restaurants?|restaurant-profile|venues?|cities|city|states?|wine|winer(?:y|ies)|hotels?|h|events?|experiences?|trails?|tours?|book(?:ing)?|reserve|reservations?|location|local|profile|pages|pg|wiki|menu|california|activities|d\d*|t\d*|\d+|[a-z]{2})$/i
const site = /^(?:www|m|en|mobile|book|booking|reservations?|reserve|shop|store|tickets|visit|order|menu)\./

const spaced = (text: string) => text.replace(/[-_+]+/g, ' ').replace(/\s+/g, ' ').trim()
const decoded = (text: string) => {
  try {
    return decodeURIComponent(text)
  } catch {
    return text
  }
}

/** The name a web address gives away: "opentable.com/r/long-table-healdsburg" is "long table healdsburg". */
export function nameFromUrl(link: string): string {
  if (!URL.canParse(link)) return ''
  const { hostname, pathname } = new URL(link)
  if (!listings.test(hostname)) {
    const parts = hostname.replace(site, '').split('.')
    // "example.co.uk" ends in two parts that say nothing.
    const drop = parts.length > 2 && parts.at(-2)!.length <= 3 ? 2 : 1
    return spaced(parts.slice(0, -drop).at(-1) ?? '')
  }
  const review = decoded(pathname).match(/-Reviews?-(?:or\d+-)?([^-./]+)/)
  if (review) return spaced(review[1])
  const path = pathname.split('/').map((p) => decoded(p).replace(/\.html?$/, '').replace(/\.[a-z]{2}(?:-[a-z]{2})?$/, '')).filter(Boolean)
  // After "venues" comes the venue itself, not its city.
  const venue = path.findIndex((p) => /^(venues?|r|biz|restaurant)$/i.test(p))
  const names = (venue >= 0 && path[venue + 1] ? path.slice(venue + 1) : path).filter((p) => !steps.test(p) && /\p{L}{2}/u.test(p))
  const named = /alltrails|recreation/.test(hostname) ? names.at(-1) : names[0]
  return spaced((named ?? '').replace(/[-_]tickets[-_]\d+$/, '').replace(/[-_]\d+$/, ''))
}

const empty = /^(home|homepage|home page|welcome|menus?|reservations?|book (?:now|online|a table)|official (?:site|website)|about|about us|contact|contact us|visit|visit us|events?|opentable|resy|tock|yelp|tripadvisor|untitled)$/i

/** The place's name in a page title such as "Reservations | Long Table | Healdsburg". */
export function pageTitle({ title, site: owner }: Pick<PageFacts, 'title' | 'site'>): string {
  const parts = title.split(/\s+[|–—·•:-]\s+|\s*\|\s*/).map((p) => p.replace(/^(?:welcome to|visit|book|reserve(?: at)?)\s+/i, '').trim()).filter(Boolean)
  const own = parts.filter((p) => !empty.test(p))
  return own[0] ?? (empty.test(owner) ? '' : owner)
}

/** A web link in pasted or shared text, without the punctuation after it. */
export const findWebLink = (text: string): string | undefined => {
  const link = text.match(/https?:\/\/[^\s<>"]+/i)?.[0].replace(/[).,;!?\]]+$/, '')
  if (link) return URL.canParse(link) ? link : undefined
  // Typed without "https": only when the address is all there is.
  const bare = text.trim()
  return /^(?:[a-z\d-]+\.)+(?:com|org|net|co|io|wine|restaurant|bar|cafe|menu|travel|us|uk|fr|it|es|de|ca|info|app|site)(?:\/\S*)?$/i.test(bare) ? `https://${bare}` : undefined
}
