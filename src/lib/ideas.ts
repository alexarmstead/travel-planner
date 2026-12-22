import { kindNames } from './kinds'
import { isNear, type Near } from './near'
import { categories, type Category, type PlaceFields } from './types'

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/['’]/g, '')
const words = (text: string) => plain(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean)
/** Words that come and go in a name without making it another place. */
const loose = /^(the|a|an|and|of|at|in|on|near|de|la|le|el|winery|wines?|vineyards?|cellars?|estate|restaurant|cafe|bar|bistro|tasting|room)$/

/** Whether the map found the very place that was named, and not merely something like it. */
export function sameName(query: string, { name, address }: Pick<PlaceFields, 'name' | 'address'>): boolean {
  const town = new Set(words(address))
  const [asked, found] = [words(query), words(name)]
  // "Flour & Salt, Healdsburg" names the town as well; a town may also be part of the name itself.
  const rest = asked.filter((w) => !town.has(w) || found.includes(w))
  const [a, b] = [rest.filter((w) => !loose.test(w)), found.filter((w) => !loose.test(w))]
  if (!a.length || !b.length) return rest.length > 0 && rest.join(' ') === found.join(' ')
  return a.every((w) => found.includes(w)) && b.every((w) => asked.includes(w) || town.has(w))
}

/** The first result that is that place, and close enough to the trip. */
export const pickIdea = (query: string, found: PlaceFields[], near: Near | undefined) => found.find((p) => sameName(query, p) && isNear(p, near))

/** "Restaurant", "food" or "lunch" as a kind of place. */
export function kindFrom(text: unknown): Category | undefined {
  const kind = plain(String(text ?? ''))
  return categories.find((c) => c === kind || plain(kindNames[c]) === kind)
    ?? (/lunch|dinner|breakfast|brunch|cafe|bakery/.test(kind) ? 'food' : /bar|drink/.test(kind) ? 'cocktails' : undefined)
}
