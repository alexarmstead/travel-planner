import { expect, it } from 'vitest'
import { categoryOf, findSaved, toPlace } from './photon'

it('turns a search result into a place', () => {
  const place = toPlace({
    geometry: { coordinates: [2.35, 48.86] },
    properties: { name: 'Some Hotel', housenumber: '5', street: 'Rue Test', city: 'Paris', country: 'France', osm_key: 'tourism', osm_value: 'hotel' },
  })
  expect(place).toMatchObject({ name: 'Some Hotel', lat: 48.86, lng: 2.35, address: '5 Rue Test, Paris, France', category: 'stay' })
  expect(findSaved([{ ...place, id: 'a' }], { ...place, lat: 48.8601 })?.id).toBe('a')
  expect(findSaved([{ ...place, id: 'a' }], { ...place, name: 'Other' })).toBeUndefined()
})

it('names an address by its street', () =>
  expect(toPlace({ geometry: { coordinates: [0, 0] }, properties: { housenumber: '5', street: 'Rue Test', city: 'Paris' } }))
    .toMatchObject({ name: '5 Rue Test', address: 'Paris' }))

it('sorts results into categories', () => {
  expect(categoryOf('aeroway', 'aerodrome')).toBe('transport')
  expect(categoryOf('amenity', 'restaurant')).toBe('food')
  expect(categoryOf('natural', 'peak')).toBe('activity')
  expect(categoryOf('leisure', 'golf_course')).toBe('activity')
  expect([categoryOf('craft', 'winery'), categoryOf('shop', 'wine'), categoryOf('amenity', 'bar')]).toEqual(['winery', 'winery', 'cocktails'])
  expect(categoryOf('place', 'city')).toBe('other')
})

it('takes the kind from the name when the map has none', () => {
  const kind = (name: string, osm_key: string) => toPlace({ geometry: { coordinates: [0, 0] }, properties: { name, osm_key, osm_value: 'yes' } }).category
  expect([kind('Hill Cellars', 'building'), kind('Beach Road', 'highway'), kind('Long Table', 'building')]).toEqual(['winery', 'other', 'other'])
})
