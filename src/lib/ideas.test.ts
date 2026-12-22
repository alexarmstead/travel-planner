import { expect, it } from 'vitest'
import { kindFrom, pickIdea, sameName } from './ideas'

const place = (name: string, address = '1 Main St, Testville, Oregon', lat = 45) => ({ name, address, lat, lng: -123, category: 'food' as const, url: '', notes: '' })

it('accepts only the place that was named', () => {
  expect(sameName('Flour & Salt, Testville', place('Flour and Salt'))).toBe(true)
  expect(sameName('Ridge Winery', place('Ridge Vineyards'))).toBe(true)
  expect(sameName('Café Olé', place('Cafe Ole'))).toBe(true)
  expect(sameName('Testville Museum', place('Testville Museum'))).toBe(true)
  expect(sameName('Lark Bar', place('Quail Bar'))).toBe(false)
  expect(sameName('Lark', place('Lark Street Garage'))).toBe(false)
  expect(sameName('Flour & Salt', place('Salt'))).toBe(false)
  expect(sameName('The Bar', place('Bar Restaurant'))).toBe(false)
})

it('takes the one near the trip', () => {
  const found = [place('Lark Bar', '', 10), place('Lark Bar')]
  expect(pickIdea('Lark Bar', found, { lat: 45.1, lng: -123 })).toBe(found[1])
  expect(pickIdea('Lark Bar', found, undefined)).toBeUndefined()
})

it('reads a kind in the words it may come in', () => {
  expect(['Restaurant', 'winery', 'Dinner', 'Wine bar', 'Hotel', 'thing', undefined].map(kindFrom)).toEqual(['food', 'winery', 'food', 'cocktails', 'stay', undefined, undefined])
})
