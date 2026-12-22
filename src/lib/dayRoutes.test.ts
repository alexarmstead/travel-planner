import { expect, it } from 'vitest'
import { dayRoutes, dayStops } from './dayRoutes'
import { testItem, testPlace } from './testItems'

const places = new Map(['inn', 'mill', 'table', 'here', 'there'].map((id, i) => [id, testPlace(id, 10 + i / 10, 10)]))
const at = (placeId: string, time: string, more = {}) => testItem(placeId + time, 'activity', `2030-01-05 ${time}`, '2030-01-05', { placeId, ...more })
const inn = testItem('night', 'stay', '2030-01-04', '2030-01-07', { placeId: 'inn' })
const names = (items: Parameters<typeof dayStops>[0]) => dayStops(items, '2030-01-05', places).map((p) => p.map((s) => s.id))

it('strings a day together from the hotel and back, each stop once in a row', () => {
  const items = [inn, at('mill', '10:00'), at('mill', '11:00'), at('table', '19:00')]
  expect(names(items)).toEqual([['inn', 'mill', 'table', 'inn']])
  expect(dayRoutes(items, '2030-01-05', places)).toHaveLength(1)
})
it('does not drive a flight', () => {
  const flight = testItem('f', 'flight', '2030-01-05 12:00', '2030-01-05', { placeId: 'here', toPlaceId: 'there' })
  expect(names([inn, flight, at('table', '19:00')])[0]).toEqual(['inn', 'here'])
  expect(names([inn, flight, at('table', '19:00')])[1].slice(0, 2)).toEqual(['there', 'table'])
})
it('has no route for a single stop', () => {
  expect(dayRoutes([at('mill', '10:00')], '2030-01-05', places)).toEqual([])
})
