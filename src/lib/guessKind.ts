import type { Category, PlaceFields } from './types'

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Whole words that say what a place is. Two-word ones come first, so "beer garden" is not a garden. */
const words: [Category, string][] = [
  ['food', 'sushi bar|oyster bar|raw bar|juice bar|salad bar|snack bar|espresso bar|coffee bar|coffee house|tea house|ice cream|olive garden|food hall'],
  ['cocktails', 'beer garden|wine bar|cocktail bar|night ?club|tap ?room|public house|beach bar'],
  ['winery', 'tasting rooms?|wine cellars?|wine estate'],
  ['stay', 'bed and breakfast|bed & breakfast|b&b|guest ?house|holiday inn|hyatt|hilton|marriott|airbnb'],
  ['activity', 'farmers market|botanical gardens?|state park|national park'],
  ['transport', 'car rentals?|rental cars?|(?:train|bus|railway|metro|subway|central) station|ferry (?:terminal|building|landing)|bus stop'],
  ['winery', 'winery|wineries|vineyards?|cellars?|winegrowers|vintners|estate|domaine|chateau|bodegas?|wines'],
  ['stay', 'inn|hotel|lodge|resort|motel|hostel|suites|campground|villas?|ryokan|riad|auberge|cottages?|hacienda'],
  ['cocktails', 'bar|lounge|tavern|brewery|brewing|pub|saloon|distillery|speakeasy|cantina|taproom|alehouse|taphouse|cocktails'],
  ['food', 'cafe|bistro|kitchen|restaurant|ristorante|trattoria|osteria|bakery|boulangerie|patisserie|brasserie|grill|diner|deli|delicatessen|pizzeria|pizza|taqueria|tacos|steakhouse|creamery|gelato|gelateria|coffee|roasters|sushi|ramen|izakaya|eatery|bbq|barbecue|noodles|donuts|doughnuts|bagels|rotisserie|smokehouse|chophouse'],
  ['activity', 'museum|parks?|trails?|trailhead|beach|gardens?|gallery|galleries|walk|zoo|aquarium|theat(?:er|re)|falls|waterfall|lake|redwoods|grove|lighthouse|castle|cathedral|cave|caves|spa|tours?|hike|viewpoint|overlook|preserve|reserve|observatory|arboretum|monument|memorial|market|plaza|pier'],
  ['transport', 'airport|airfield|station|heliport|marina ferry|ferry'],
]
const rules = words.map(([kind, list]) => [kind, new RegExp(String.raw`(?<![\p{L}\d])(?:${list})(?![\p{L}\d])`, 'giu')] as const)

/** The kind named last wins, as in "Vineyard Inn" or "Hotel Bar". A longer name covers the words inside it. */
function lastKind(text: string): Category | undefined {
  let best: { from: number; to: number; kind: Category } | undefined
  for (const [kind, rule] of rules) {
    for (const hit of text.matchAll(rule)) {
      const [from, to] = [hit.index, hit.index + hit[0].length]
      if (!best || to > best.to || (to === best.to && from < best.from)) best = { from, to, kind }
    }
  }
  return best?.kind
}

/** What kind of place a name suggests, or undefined when it says nothing. */
export function guessKind(name: string): Category | undefined {
  const text = plain(name)
  // "Inn at the Vineyard" is an inn: what comes before the little word counts first.
  const [head] = text.split(/\s(?:at|of|on|in|by|near|from|with)\s|,|\s[-–—|]\s/)
  return lastKind(head) ?? lastKind(text)
}

const types: [Category, RegExp][] = [
  ['winery', /winery|vineyard/i],
  ['cocktails', /bar(?:orpub)?$|pub$|brewery|distillery|nightclub/i],
  ['food', /restaurant|cafe|coffee|bakery|foodestablishment|icecream/i],
  ['stay', /hotel|lodging|motel|resort|bedandbreakfast|hostel|campground|accommodation|apartment|vacationrental/i],
  ['transport', /airport|station|busstop|flight|trainreservation|taxi|ferry|autorental/i],
  ['activity', /event|festival|museum|gallery|park|zoo|aquarium|beach|garden|touristattraction|landmark|theater|cinema|spa$|sportsactivity|golf|trail|performance|exhibition/i],
]
/** The kind behind a schema.org type, such as "Restaurant" or "https://schema.org/BarOrPub". */
export function kindFromSchema(type: string): Category | undefined {
  const name = type.replace(/^.*[/#:]/, '').replace(/[\s_-]/g, '')
  return name ? types.find(([, rule]) => rule.test(name))?.[0] : undefined
}

/** Gives a place without a kind the one its name suggests, so nobody has to choose it. */
export const withKind = <T extends PlaceFields>(place: T): T =>
  place.category === 'other' ? { ...place, category: guessKind(place.name) ?? 'other' } : place
