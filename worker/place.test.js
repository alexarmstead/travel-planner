import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import worker from './index.js'

const PROJECT = 'travel-planner-fd874'
const rsa = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) }
const encode = (data) => Buffer.from(data).toString('base64url')
let pair, jwk, asked, search, details, photo

async function ask(path, body, env = { GOOGLE_MAPS_KEY: 'maps-key\n' }) {
  const now = Math.floor(Date.now() / 1000)
  const claims = { aud: PROJECT, iss: `https://securetoken.google.com/${PROJECT}`, sub: 'ada', iat: now, exp: now + 60 }
  const text = `${encode(JSON.stringify({ alg: 'RS256', kid: 'k1' }))}.${encode(JSON.stringify(claims))}`
  const signature = encode(await crypto.subtle.sign(rsa.name, pair.privateKey, new TextEncoder().encode(text)))
  const headers = { Origin: 'https://alexarmstead.github.io', Authorization: `Bearer ${text}.${signature}` }
  const response = await worker.fetch(new Request(`https://w.test${path}`, { method: 'POST', headers, body: JSON.stringify(body) }), env)
  return [response.status, await response.json()]
}
const about = async (more, env) => ask('/place', { place: { ...cellar, ...more } }, env)

const cellar = { name: 'Test Cellar', address: '1 Test St', lat: 38.6, lng: -122.8 }
const full = {
  id: 'FoundPlaceId22', displayName: { text: 'Test Cellar' }, location: { latitude: 38.601, longitude: -122.8 },
  primaryTypeDisplayName: { text: 'Winery' }, googleMapsUri: 'https://maps.google.com/?cid=1', businessStatus: 'OPERATIONAL',
  regularOpeningHours: { periods: [{ open: { day: 2, hour: 11, minute: 0 }, close: { day: 2, hour: 17, minute: 0 } }, { open: {} }], weekdayDescriptions: ['Tuesday: 11:00 AM – 5:00 PM'] },
  rating: 4.6, userRatingCount: 120, priceLevel: 'PRICE_LEVEL_MODERATE',
  priceRange: { startPrice: { currencyCode: 'USD', units: '30' }, endPrice: { currencyCode: 'USD', units: '50' } },
  websiteUri: 'http://cellar.example/', nationalPhoneNumber: '(555) 010-0000', editorialSummary: { text: 'A quiet cellar.' },
  generativeSummary: { overview: { text: 'long '.repeat(400), languageCode: 'en' }, overviewFlagContentUri: 'https://maps.example/flag', disclosureText: { text: 'Summarized with Gemini' } },
  reviewSummary: { text: { text: 'People like it.' }, flagContentUri: 'https://maps.example/flag2', disclosureText: { text: 'Summarized with Gemini' }, reviewsUri: 'https://maps.example/reviews' },
  photos: Array.from({ length: 9 }, (_, i) => ({ name: `places/FoundPlaceId22/photos/ph_${i}`, widthPx: 400, heightPx: 300, googleMapsUri: 'https://maps.google.com/photo', authorAttributions: [{ displayName: 'Ada', uri: '//maps.google.com/ada' }] })),
  reservable: true, outdoorSeating: true, allowsDogs: false, servesWine: true, accessibilityOptions: { wheelchairAccessibleEntrance: true },
  parkingOptions: { freeParkingLot: true, paidStreetParking: true },
}

beforeAll(async () => {
  pair = await crypto.subtle.generateKey(rsa, true, ['sign', 'verify'])
  jwk = { ...(await crypto.subtle.exportKey('jwk', pair.publicKey)), kid: 'k1' }
})
beforeEach(() => {
  asked = []
  search = () => Response.json({ places: [{ id: 'FoundPlaceId22' }] })
  details = () => Response.json(full)
  photo = (url) => Response.json({ name: 'x', photoUri: `https://photos.example/${url.pathname.split('/')[5]}` })
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  vi.stubGlobal('fetch', async (address, options = {}) => {
    if (address.includes('service_accounts')) return Response.json({ keys: [jwk] })
    const url = new URL(address)
    asked.push({ url, headers: options.headers, body: options.body && JSON.parse(options.body) })
    if (url.pathname.endsWith(':searchText')) return search()
    return url.pathname.endsWith('/media') ? photo(url) : details(url)
  })
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('finds a place by name with a free search, then says what to expect there', async () => {
  const [status, { place }] = await about()
  expect(status).toBe(200)
  expect(asked.map((a) => a.url.pathname)).toEqual(['/v1/places:searchText', '/v1/places/FoundPlaceId22'])
  expect(asked[0].headers['X-Goog-FieldMask']).toBe('places.id')
  expect(asked[0].body).toMatchObject({ textQuery: 'Test Cellar, 1 Test St', locationBias: { circle: { center: { latitude: 38.6, longitude: -122.8 }, radius: 500 } } })
  const fields = asked[1].headers['X-Goog-FieldMask'].split(',')
  expect(fields).toEqual(expect.arrayContaining(['id', 'location', 'rating', 'generativeSummary', 'reviewSummary', 'photos', 'regularOpeningHours.periods']))
  expect(fields).not.toContain('reviews')
  expect(new Set(fields).size).toBe(fields.length)
  expect(place).toMatchObject({
    googleId: 'FoundPlaceId22', mapsUrl: 'https://maps.google.com/?cid=1', kind: 'Winery', rating: 4.6, ratings: 120, price: '$30-50', summary: 'A quiet cellar.',
    traits: ['Takes reservations', 'Outdoor seating', 'Wheelchair accessible entrance', 'Free parking lot', 'Serves wine'],
    phone: '(555) 010-0000', website: 'http://cellar.example/', text: ['Tuesday: 11:00 AM – 5:00 PM'], closedForGood: false,
    reviews: { text: 'People like it.', disclosure: 'Summarized with Gemini', flagUrl: 'https://maps.example/flag2', url: 'https://maps.example/reviews' },
  })
  expect(place.periods).toEqual([{ open: { day: 2, hour: 11, minute: 0 }, close: { day: 2, hour: 17, minute: 0 } }])
  expect(place.ai.text).toBe(full.generativeSummary.overview.text)
  expect(place.photos).toHaveLength(6)
  expect(place.photos[0]).toEqual({ name: 'places/FoundPlaceId22/photos/ph_0', width: 400, height: 300, by: [{ name: 'Ada', url: 'https://maps.google.com/ada' }], mapsUrl: 'https://maps.google.com/photo' })
})

it('uses a stored id without searching, and searches when the id has gone stale', async () => {
  await about({ googleId: 'KnownPlaceId1' })
  expect(asked.map((a) => a.url.pathname)).toEqual(['/v1/places/KnownPlaceId1'])
  asked = []
  details = (url) => (url.pathname.includes('Known') ? new Response('', { status: 404 }) : Response.json(full))
  expect((await about({ googleId: 'KnownPlaceId1' }))[1].place.googleId).toBe('FoundPlaceId22')
  expect(asked).toHaveLength(3)
  expect(await ask('/place', { place: { googleId: 'KnownPlaceId1' } })).toEqual([200, { place: null }])
})

it('answers null, never 404, for a place Google does not know, and refuses a namesake', async () => {
  search = () => Response.json({})
  expect(await about()).toEqual([200, { place: null }])
  search = () => Response.json({ places: [{ id: 'FoundPlaceId22' }] })
  details = () => Response.json({ ...full, location: { latitude: 40, longitude: -122.8 } })
  expect(await about()).toEqual([200, { place: null }])
  details = () => Response.json({ ...full, location: undefined })
  expect(await about()).toEqual([200, { place: null }])
  details = () => new Response('', { status: 404 })
  expect(await about()).toEqual([200, { place: null }])
})

it('tells bad input, a missing key and a failing Google apart', async () => {
  for (const place of [undefined, {}, { name: 'x' }, { ...cellar, name: ' ' }, { ...cellar, lat: 95 }, { googleId: 'no/../good!' }]) {
    expect((await ask('/place', { place }))[0]).toBe(400)
  }
  expect(await about({}, {})).toEqual([503, { error: 'no key' }])
  expect(asked).toEqual([])
  details = () => Response.json({ error: 'maps-key is not allowed' }, { status: 403 })
  expect(await about()).toEqual([502, { error: 'google failed' }])
  search = () => Promise.reject(new Error('down'))
  expect(await about()).toEqual([502, { error: 'google failed' }])
})

it('leaves out AI summaries that miss what Google requires beside them', async () => {
  details = () => Response.json({ ...full,
    generativeSummary: { ...full.generativeSummary, disclosureText: undefined, disclaimerText: { text: 'Made by AI' } },
    reviewSummary: { ...full.reviewSummary, flagContentUri: 'javascript:alert(1)' } })
  let [, { place }] = await about()
  expect(place.ai.disclosure).toBe('Made by AI')
  expect(place).not.toHaveProperty('reviews')
  details = () => Response.json({ ...full, generativeSummary: { overview: { text: 'x' }, overviewFlagContentUri: 'https://a.example/' }, reviewSummary: { ...full.reviewSummary, reviewsUri: undefined } })
  ;[, { place }] = await about()
  expect(place).not.toHaveProperty('ai')
  expect(place).not.toHaveProperty('reviews')
})

it('gives a whole answer for a place Google knows little about', async () => {
  details = () => Response.json({ id: 'FoundPlaceId22', location: full.location, businessStatus: 'CLOSED_PERMANENTLY', websiteUri: 'ftp://x.example/' })
  expect((await about())[1].place).toEqual({
    googleId: 'FoundPlaceId22', mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Test+Cellar&query_place_id=FoundPlaceId22',
    kind: '', price: '', summary: '', traits: [], phone: '', website: '', photos: [], periods: [], text: [], closedForGood: true,
  })
})

it('words prices plainly', async () => {
  const usd = (units) => ({ currencyCode: 'USD', units })
  const cases = [
    [{ priceRange: { startPrice: usd('100') } }, '$100+'],
    [{ priceRange: { endPrice: usd('10') } }, 'Up to $10'],
    [{ priceRange: { startPrice: { currencyCode: 'JPY', units: '1000' }, endPrice: { currencyCode: 'JPY', units: '2000' } } }, '¥1,000-2,000'],
    [{ priceRange: { startPrice: { currencyCode: '?', units: '1' } }, priceLevel: 'PRICE_LEVEL_VERY_EXPENSIVE' }, '$$$$'],
    [{ priceLevel: 'PRICE_LEVEL_FREE' }, 'Free'],
    [{ priceLevel: 'PRICE_LEVEL_UNSPECIFIED' }, ''],
  ]
  for (const [more, price] of cases) {
    details = () => Response.json({ ...full, priceRange: undefined, priceLevel: undefined, ...more })
    expect((await about())[1].place.price).toBe(price)
  }
})

it('passes on the browser key for the embedded map, and never the other one', async () => {
  const [, answer] = await about({}, { GOOGLE_MAPS_KEY: 'maps-key', GOOGLE_EMBED_KEY: 'embed-key' })
  expect(answer.place.embedKey).toBe('embed-key')
  const [, without] = await about()
  expect(without.place).not.toHaveProperty('embedKey')
  expect(JSON.stringify([answer, without])).not.toContain('maps-key')
})

it('gives addresses for photos, only for real photo names, and leaves out failures', async () => {
  const names = ['places/FoundPlaceId22/photos/good', 'places/FoundPlaceId22/photos/bad', 'places/x/photos/y/../../z', 'places/x/photos/y?key=1', 7]
  photo = (url) => (url.pathname.includes('/bad/') ? new Response('', { status: 400 }) : Response.json({ photoUri: 'https://photos.example/1' }))
  expect(await ask('/photos', { names, width: 9000 })).toEqual([200, { photos: [{ name: names[0], url: 'https://photos.example/1' }] }])
  expect(asked.map((a) => a.url.href)).toEqual(names.slice(0, 2).map((n) => `https://places.googleapis.com/v1/${n}/media?maxWidthPx=1600&skipHttpRedirect=true`))
  expect(asked[0].headers['X-Goog-Api-Key']).toBe('maps-key')
  await ask('/photos', { names: names.slice(0, 1), width: 1 })
  expect(asked.at(-1).url.searchParams.get('maxWidthPx')).toBe('200')
  asked = []
  await ask('/photos', { names: Array.from({ length: 9 }, (_, i) => `places/a/photos/${i}`) })
  expect(asked).toHaveLength(6)
  expect((await ask('/photos', { names: names.slice(2) }))[0]).toBe(400)
  expect((await ask('/photos', {}))[0]).toBe(400)
  expect((await ask('/photos', { names }, {}))[0]).toBe(503)
})

it('does not take the shop next door for the place that was asked about', async () => {
  expect(await ask('/place', { place: { name: 'Hilltop Bakery', address: '', lat: 38.6, lng: -122.8 } })).toEqual([200, { place: null }])
})
