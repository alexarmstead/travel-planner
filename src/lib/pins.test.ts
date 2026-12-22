import { expect, it } from 'vitest'
import { flightLines, greatCircle, itemNumbers, numberedPins, unscheduled } from './pins'
import { testItem, testPlace } from './testItems'

const list = [testPlace('home', 10, 10), testPlace('hotel', 20, 20), testPlace('museum'), testPlace('idea')]
const places = new Map(list.map((p) => [p.id, p]))
const flight = testItem('f', 'flight', '2030-01-01 08:00', undefined, { placeId: 'home', toPlaceId: 'hotel' })
const visit = testItem('m', 'activity', '2030-01-02 09:00', undefined, { placeId: 'museum' })
const stay = testItem('s', 'stay', '2030-01-01', '2030-01-03', { placeId: 'hotel' })
const items = [visit, stay, flight]

it('numbers places in day order, once each', () => {
  const all = numberedPins(items, ['2030-01-01', '2030-01-02'], places)
  expect(all.map((p) => `${p.number} ${p.place.id}`)).toEqual(['1 home', '2 hotel', '3 museum'])
  expect(itemNumbers(flight, all)).toBe('1–2')
  expect(numberedPins(items, ['2030-01-02'], places).map((p) => p.place.id)).toEqual(['museum', 'hotel'])
})

it('shows only the arrival on the day a flight lands', () => {
  const overnight = { ...flight, end: { ...flight.end, date: '2030-01-02' } }
  expect(numberedPins([overnight], ['2030-01-02'], places).map((p) => p.place.id)).toEqual(['hotel'])
})

it('lists places with no plan', () => expect(unscheduled(list, items).map((p) => p.id)).toEqual(['idea']))

it('draws flights only, and ignores a deleted place', () => {
  expect(flightLines(items, places)).toHaveLength(1)
  expect(flightLines([{ ...flight, toPlaceId: 'gone' }], places)).toEqual([])
})

it('curves toward the pole and does not jump at the date line', () => {
  const line = greatCircle({ lat: 37.6, lng: -122.4 }, { lat: 35.5, lng: 139.8 })
  expect(Math.max(...line.map(([, lat]) => lat))).toBeGreaterThan(45)
  expect(line.slice(1).every(([lng], i) => Math.abs(lng - line[i][0]) < 20)).toBe(true)
  expect(line.at(-1)![0]).toBeCloseTo(139.8 - 360)
})
