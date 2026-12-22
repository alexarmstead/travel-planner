import { expect, it } from 'vitest'
import { guessKind, kindFromSchema, withKind } from './guessKind'
import { testPlace } from './testItems'

it.each([
  ['Ridge Road Winery', 'winery'], ['Quiet Hill Vineyards', 'winery'], ['Stone Cellars', 'winery'], ['Mill Creek Tasting Room', 'winery'], ['Example Family Estate', 'winery'],
  ['The Orchard Inn', 'stay'], ['Hotel Example', 'stay'], ['Vineyard Inn', 'stay'], ['Inn at the Vineyard', 'stay'], ['Pine Lodge', 'stay'],
  ['Lark Bar', 'cocktails'], ['7 Stones Tavern', 'cocktails'], ['Hotel Bar', 'cocktails'], ['Plaza Beer Garden', 'cocktails'], ['Test Wine Bar', 'cocktails'], ['Creek Brewery', 'cocktails'],
  ['Corner Café', 'food'], ['May Kitchen', 'food'], ['Quail Bakery', 'food'], ['Garden Bistro', 'food'], ['Sushi Bar Test', 'food'], ['Trattoria Uno', 'food'],
  ['City Museum', 'activity'], ['River Walk', 'activity'], ['Goat Rock Beach', 'activity'], ['Museum of Wine', 'activity'], ['Goat Rock Trail', 'activity'],
  ['San Francisco Airport', 'transport'], ['Union Train Station', 'transport'],
])('%s is %s', (name, kind) => expect(guessKind(name)).toBe(kind))

it('says nothing when the name does not', () => {
  // Parts of words do not count: "Barnaby" is no bar, "Parker" no park, "Innes" no inn.
  for (const name of ['Barnaby', 'Parker House', 'Innes Place', 'Long Table', '', 'Winslow']) expect(guessKind(name)).toBeUndefined()
})

it('reads schema.org types', () => {
  const kinds = ['Restaurant', 'https://schema.org/Winery', 'Hotel', 'BarOrPub', 'MusicEvent', 'CafeOrCoffeeShop', 'Airport', 'wine_bar', 'WebSite', '']
  expect(kinds.map(kindFromSchema)).toEqual(['food', 'winery', 'stay', 'cocktails', 'activity', 'food', 'transport', 'cocktails', undefined, undefined])
})

it('fills in only a missing kind', () => {
  expect(withKind({ ...testPlace('Lark Bar'), category: 'other' }).category).toBe('cocktails')
  expect(withKind({ ...testPlace('Lark Bar'), category: 'food' }).category).toBe('food')
  expect(withKind({ ...testPlace('Long Table'), category: 'other' }).category).toBe('other')
})
