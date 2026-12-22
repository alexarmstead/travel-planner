import { expect, it } from 'vitest'
import { closeTogether, dayRouteUrls, directionsUrl, googleMapsUrl, mergeResults } from './results'
import { testPlace } from './testItems'

const { id: _, ...cafe } = testPlace('Rose Cafe', 45, 5)
const saved = [testPlace('Rose Garden', 45.1, 5), { ...testPlace('Rose Cafe', 45, 5), id: 's2' }, testPlace('Museum')]

it('letters saved matches, then new finds, without repeating a spot', () => {
  const results = mergeResults('rose', saved, [cafe, { ...cafe, name: 'Rose Bar' }])
  expect(results.map((r) => `${r.letter} ${r.place.name} ${r.savedId ?? '-'}`)).toEqual(['A Rose Garden Rose Garden', 'B Rose Cafe s2', 'C Rose Bar -'])
  expect(mergeResults('coffee', saved, [cafe])[0].savedId).toBe('s2')
})

it('frames only the results around the first', () =>
  expect(closeTogether([testPlace('a', 45, 5), testPlace('b', 45.2, 5.1), testPlace('far', 10, 10)]).map((p) => p.id)).toEqual(['a', 'b']))

it('links to Google Maps by name, by coordinates, or by the shared link', () => {
  expect(googleMapsUrl({ ...cafe, name: 'Rose & Co', address: 'Lyon' })).toBe('https://www.google.com/maps/search/?api=1&query=Rose+%26+Co%2C+Lyon')
  expect(googleMapsUrl({ ...cafe, name: 'Pinned place' })).toBe('https://www.google.com/maps/search/?api=1&query=45%2C5')
  expect(googleMapsUrl({ ...cafe, url: 'https://maps.app.goo.gl/x' })).toBe('https://maps.app.goo.gl/x')
  expect(googleMapsUrl({ ...cafe, url: 'https://rose.example' })).toContain('query=45')
})

it('opens a known place by its Google id, and routes a day in Google Maps without dropping stops', () => {
  const at = (name: string, more = {}) => ({ name, address: `${name} St`, lat: 1, lng: 2, category: 'food' as const, url: '', notes: '', ...more })
  expect(new URL(googleMapsUrl(at('Cafe', { googleId: 'abc' }))).searchParams.get('query_place_id')).toBe('abc')
  expect(googleMapsUrl(at('Cafe', { googleId: 'abc', url: 'https://maps.app.goo.gl/x' }))).toBe('https://maps.app.goo.gl/x')
  expect(new URL(dayRouteUrls([at('Pin', { address: '', googleId: 'abc' }), at('B')])[0]).searchParams.get('origin')).toBe('1,2')
  expect(directionsUrl(at('Pinned place', { address: '', googleId: 'abc' }))).not.toContain('abc')
  const way = new URL(directionsUrl(at('Cafe', { googleId: 'abc' }), { from: at('Inn'), mode: 'walk' })).searchParams
  expect([way.get('origin'), way.get('destination_place_id'), way.get('travelmode')]).toEqual(['Inn, Inn St', 'abc', 'walking'])
  expect(dayRouteUrls([at('A')])).toEqual([])
  const routes = dayRouteUrls(['A', 'B', 'C', 'D', 'E', 'F', 'G'].map((n) => at(n))).map((u) => new URL(u).searchParams)
  expect(routes.map((r) => [r.get('origin'), r.get('waypoints'), r.get('destination')])).toEqual([
    ['A, A St', 'B, B St|C, C St|D, D St', 'E, E St'], ['E, E St', 'F, F St', 'G, G St'],
  ])
})
