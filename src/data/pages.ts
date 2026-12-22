import type { PageFacts, ReadPlan } from '../lib/about'
import { guessKind, kindFromSchema } from '../lib/guessKind'
import { itemCategory, typeForCategory } from '../lib/items'
import type { Near } from '../lib/near'
import { nameFromUrl, pageTitle } from '../lib/pageName'
import { toReadPlan, typeOf, wholePlan, type FoundPlan } from '../lib/foundPlans'
import { readQuick, type Quick } from '../lib/quickText'
import type { Place, PlaceFields } from '../lib/types'
import type { LinkPlaces } from './links'
import { searchPlaces } from './search'
import { askPage, askPlans } from './worker'

/** Runs searches in turn until one finds something. */
async function firstFound(queries: string[], near: Near | undefined, signal: AbortSignal): Promise<PlaceFields[]> {
  for (const query of new Set(queries.map((q) => q.trim()).filter((q) => q.length > 2))) {
    const found = await searchPlaces(query, near, signal)
    if (found.length) return found
  }
  return []
}

/**
 * Finds the place a web page is about: from what the page says, or, while the Worker cannot read pages,
 * from the name in its address. `text` is the name to go by when nothing is found.
 */
export async function placesFromPage(link: string, near: Near | undefined, signal: AbortSignal): Promise<LinkPlaces> {
  const page: PageFacts | null = await askPage(link).catch(() => null)
  signal.throwIfAborted()
  const name = (page && pageTitle(page)) || nameFromUrl(link)
  const address = page?.address ?? ''
  const category = (page && kindFromSchema(page.kind)) ?? guessKind(name)
  const when = page?.date ? { date: page.date, time: page.time } : undefined
  const own = (place: PlaceFields): PlaceFields => ({ ...place, category: place.category === 'other' ? (category ?? 'other') : place.category, url: link })
  if (page && page.lat !== undefined && page.lng !== undefined) {
    return { text: name, when, exact: true, found: [{ name, lat: page.lat, lng: page.lng, address, category: category ?? 'other', url: link, notes: '' }] }
  }
  // With an address, the spot is sure even when the open map does not know the name.
  const street = address.split(',').map((p) => p.trim())
  const [spot] = address ? await firstFound([address, street.slice(0, 2).join(', ')], near, signal) : []
  const named = (await firstFound([name], near, signal).catch((error) => {
    if (spot) return []
    throw error
  })).map(own)
  if (!spot) return { text: name, when, exact: false, found: named }
  const at = { ...spot, name, address, category: category ?? named[0]?.category ?? 'other', url: link }
  return { text: name, when, exact: true, found: [at, ...named.filter((p) => p.name.toLowerCase() !== name.toLowerCase())] }
}

/** Finds the places of plans read out of a text. Saved places come first, and are not looked up again. */
async function withPlaces(plan: ReadPlan, saved: Place[], near: Near | undefined, signal: AbortSignal): Promise<FoundPlan> {
  const type = typeOf(plan)
  const look = async (name: string, address: string, around: Near | undefined): Promise<Place | undefined> => {
    const words = name.trim().toLowerCase()
    if (!words) return undefined
    const known = saved.find((p) => p.name.toLowerCase() === words)
    if (known) return known
    const found = await firstFound([[name, address].filter(Boolean).join(', '), name, address], around, signal).catch(() => [])
    signal.throwIfAborted()
    if (!found[0]) return undefined
    const category = type === 'flight' || type === 'transfer' ? 'transport' : itemCategory(type)
    // The text knows the name and the address better than the open map does.
    return { ...found[0], id: '', name: type === 'flight' ? found[0].name : name, address: address || found[0].address, category: category === 'activity' && found[0].category !== 'other' ? found[0].category : category }
  }
  if (type !== 'flight' && type !== 'transfer') {
    const atPlace = await look(plan.place, plan.address, near)
    // When neither the text nor the name says what it is, the place found does.
    const sure = type !== 'activity' || plan.type === 'activity' || !atPlace || ['other', 'transport'].includes(atPlace.category)
    return { ...plan, type: sure ? type : typeForCategory(atPlace.category), atPlace }
  }
  // An airport is known by three letters, and is anywhere in the world.
  const stop = (text: string) => look(type === 'flight' && text && !/airport/i.test(text) ? `${text} airport` : text, '', type === 'flight' ? undefined : near)
  return { ...plan, type, atPlace: await stop(plan.from || plan.place), toPlace: await stop(plan.to) }
}

interface Reading {
  text: string
  days: string[]
  today: string
  saved: Place[]
  near: Near | undefined
}
/** The plans in a pasted text, such as a confirmation email, each with its place when that can be found. */
export async function plansFromText({ text, days, today, saved, near }: Reading, signal: AbortSignal): Promise<FoundPlan[]> {
  const read = await askPlans(text, days).catch(() => [])
  signal.throwIfAborted()
  const plans = read.length ? read.map(wholePlan) : [toReadPlan(readQuick(text, days, today))].filter((p) => p.title || p.flightNumber)
  const found: FoundPlan[] = []
  for (const plan of plans) found.push(await withPlaces(plan, saved, near, signal))
  return found
}
/** A plan already understood on this device, such as a typed flight, with its places. */
export const planFromQuick = (quick: Quick, saved: Place[], near: Near | undefined, signal: AbortSignal) => withPlaces(toReadPlan(quick), saved, near, signal)
