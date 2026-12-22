import { describe, expect, it } from 'vitest'
import { centerOf, isNear, nameParts, rankResults, tripArea } from './near'
import { testPlace } from './testItems'

const spot = (name: string, lat = 0, address = '') => ({ name, lat, lng: 0, address, category: 'food' as const, url: '', notes: '' })
const area = (name: string, osm_key: string, osm_value: string) => ({ geometry: { coordinates: [5, 45] as [number, number] }, properties: { name, osm_key, osm_value } })

describe('the center of a trip', () => {
  it('ignores airports and one far-off place', () => {
    const home = { ...testPlace('airport', -40, -100), category: 'transport' as const }
    expect(centerOf([home, testPlace('a', 45, 5), testPlace('b', 45.1, 5.1), testPlace('far', 60, 25)])).toEqual({ lat: 45.1, lng: 5.1 })
    expect(centerOf([home])).toBeUndefined()
  })
  it('reads places from the trip name', () => {
    expect(nameParts('Lyon 2030')).toEqual(['Lyon'])
    expect(nameParts('Spain & Portugal')).toEqual(['Spain', 'Portugal'])
    expect(nameParts('Sandy Island')).toEqual(['Sandy Island'])
  })
  it('accepts only an area that the trip is named after', () => {
    expect(tripArea('Lyon weekend', [area('Lyon Bar', 'amenity', 'bar'), area('Lyon', 'place', 'city')])).toEqual({ lat: 45, lng: 5, wide: false })
    expect(tripArea('Spain', [area('Spain', 'place', 'country')])?.wide).toBe(true)
    expect(tripArea('Anniversary', [area('Annville', 'place', 'town')])).toBeUndefined()
  })
})

it('knows which places are close to a trip', () => {
  const near = { lat: 45, lng: 5 }
  expect(isNear({ lat: 45.5, lng: 5.5 }, near)).toBe(true)
  expect(isNear({ lat: 47, lng: 5 }, near)).toBe(false)
  expect(isNear(near, { ...near, wide: true })).toBe(false)
  expect(isNear(near, undefined)).toBe(false)
})

it('puts full matches nearby first, then anywhere, once each', () => {
  const nearby = [spot('Other', 1), spot('Café Rose', 2, 'Lyon')]
  const anywhere = [spot('Cafe Rose', 50), spot('Café Rose', 2)]
  expect(rankResults('cafe rose', nearby, anywhere).map((p) => `${p.name} ${p.lat}`)).toEqual(['Café Rose 2', 'Cafe Rose 50', 'Other 1'])
})
