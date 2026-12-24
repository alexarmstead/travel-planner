import { describe, expect, it } from 'vitest'
import { changeEndTime, changeStart, itemDays, itemsOnDay, itemTitle, moveItem, planDays, reorder, retyped, zoneOnDay } from './items'
import { testItem, testPlace, when } from './testItems'
import { formatTime } from './times'

const ids = (items: { id: string }[]) => items.map((i) => i.id).join(' ')

describe('days', () => {
  it('shows a stay on every night but not at check-out', () =>
    expect(itemDays(testItem('s', 'stay', '2030-01-01', '2030-01-04'))).toEqual(['2030-01-01', '2030-01-02', '2030-01-03']))
  it('shows an overnight flight on both days', () =>
    expect(itemDays(testItem('f', 'flight', '2030-01-01 22:00', '2030-01-02 08:00'))).toHaveLength(2))
  it('keeps an arrival before the departure date on the departure day', () =>
    expect(itemDays(testItem('f', 'flight', '2030-01-02 00:30', '2030-01-01 13:00'))).toEqual(['2030-01-02']))
  it('keeps plans outside the trip dates visible', () =>
    expect(planDays('2030-01-01', '2030-01-02', [testItem('x', 'note', '2030-01-09')])).toEqual(['2030-01-01', '2030-01-02', '2030-01-09']))
})

describe('order of a day', () => {
  const day = '2030-01-01'
  const items = [
    testItem('hotel', 'stay', day, '2030-01-03'),
    testItem('flight', 'flight', `${day} 14:30`, `${day} 15:30`),
    testItem('transfer', 'transfer', day),
    testItem('breakfast', 'food', `${day} 08:00`),
  ]
  it('follows the clock, keeps untimed plans in place, and ends with the stay', () =>
    expect(ids(itemsOnDay(items, day))).toBe('breakfast transfer flight hotel'))
  it('uses a check-in time, on that day only', () => {
    const timed = items.map((i) => (i.id === 'hotel' ? { ...i, start: when(`${day} 09:00`) } : i))
    expect(ids(itemsOnDay(timed, day))).toBe('breakfast hotel transfer flight')
    expect(ids(itemsOnDay(timed, '2030-01-02'))).toBe('hotel')
  })
  it('moves an untimed plan and writes only what changed', () => {
    const changes = reorder(itemsOnDay(items, day), 'transfer', 1)
    const moved = items.map((i) => ({ ...i, ...changes.find((c) => c.id === i.id) }))
    expect(ids(itemsOnDay(moved, day))).toBe('breakfast flight transfer hotel')
    expect(reorder(itemsOnDay(items, day), 'breakfast', -1)).toEqual([])
  })
})

describe('changing times', () => {
  const flight = { start: when('2030-01-01 19:00', 'America/New_York'), end: when('2030-01-01', 'Europe/Paris') }
  it('moves both ends past midnight', () =>
    expect(moveItem({ start: when('2030-01-01 23:00'), end: when('2030-01-02 00:30') }, 1, 90)).toEqual({
      start: when('2030-01-03 00:30'),
      end: when('2030-01-03 02:00'),
    }))
  it('keeps the length when the start changes', () =>
    expect(changeStart({ start: when('2030-01-01 10:00'), end: when('2030-01-01 12:00') }, when('2030-01-02 11:00')).end)
      .toEqual(when('2030-01-02 13:00')))
  it('reads an earlier arrival as the next day', () =>
    expect(changeEndTime(flight, '08:20').date).toBe('2030-01-02'))
  it('returns to the same day once the time is corrected', () => {
    const start = when('2030-01-01 10:00')
    const typo = changeEndTime({ start, end: when('2030-01-01 11:00') }, '02:00')
    expect(typo.date).toBe('2030-01-02')
    expect(changeEndTime({ start, end: typo }, '14:00').date).toBe('2030-01-01')
  })
  it('leaves plans longer than a day alone', () =>
    expect(changeEndTime({ start: when('2030-01-01 10:00'), end: when('2030-01-02 12:00') }, '13:00').date).toBe('2030-01-02'))
})

it('titles an item from its places', () => {
  const places = new Map([['a', testPlace('a')], ['b', testPlace('b')]])
  expect(itemTitle(testItem('', 'transfer', '2030-01-01', undefined, { placeId: 'a', toPlaceId: 'b' }), places)).toBe('a to b')
  expect(itemTitle(testItem('', 'food', '2030-01-01'), places)).toBe('Restaurant')
})

it('takes the zone from the latest earlier plan', () => {
  const items = [testItem('f', 'flight', '2030-01-02', undefined, { end: when('2030-01-02', 'Asia/Tokyo') })]
  expect(zoneOnDay(items, '2030-01-05', 'UTC')).toBe('Asia/Tokyo')
  expect(zoneOnDay([], '2030-01-05', 'UTC')).toBe('UTC')
})

it('writes times', () => expect(['00:05', '12:00', '14:01'].map(formatTime)).toEqual(['12:05 AM', '12:00 PM', '2:01 PM']))

it('retypes the plans at a place when the place turns out to be another kind', () => {
  const items = [
    testItem('a', 'activity', '2030-01-01 17:00', undefined, { placeId: 'hilt' }),
    testItem('b', 'food', '2030-01-02 19:00', undefined, { placeId: 'hilt' }),
    testItem('c', 'activity', '2030-01-01 10:00', undefined, { placeId: 'museum' }),
    testItem('d', 'stay', '2030-01-01', '2030-01-02', { placeId: 'hilt' }),
  ]
  // Saved as "other", which plans as an activity; it is a bar.
  expect(retyped(items, 'hilt', 'other', 'cocktails')).toEqual([{ id: 'a', type: 'cocktails' }])
  // The dinner there was given its own type, and keeps it.
  expect(retyped(items, 'hilt', 'food', 'winery')).toEqual([{ id: 'b', type: 'winery' }])
  expect(retyped(items, 'hilt', 'other', 'sight')).toEqual([])
  expect(retyped(items, 'hilt', 'other', 'stay')).toEqual([])
})
