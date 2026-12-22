import { expect, it } from 'vitest'
import { closeTogether, googleMapsUrl, mergeResults } from './results'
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
