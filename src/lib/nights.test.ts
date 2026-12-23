import { expect, it } from 'vitest'
import { tripBases, townOf } from './nights'
import { testItem, testPlace } from './testItems'

it('finds the town in an address', () => {
  expect(townOf('1 Main St, Testville, TS 12345, USA')).toBe('Testville')
  expect(townOf('5 Test St, Testville, TS 12345')).toBe('Testville')
  expect(townOf('2482 Chugushi, Lakeside, Hill County 321-1661, Japan')).toBe('Lakeside')
  expect(townOf('5 Test St, Testville')).toBe('Testville')
  // Without a street there is no telling a town from a district or a state.
  expect(townOf('Old Quarter, Testville, Testland')).toBe('')
  expect(townOf('Testland')).toBe('')
  expect(townOf('')).toBe('')
})

it('groups the nights of a trip by where they are spent', () => {
  const places = new Map([['inn', { ...testPlace('inn'), name: 'Hill Inn', address: '1 Main St, Testville, TS 12345' }], ['lodge', { ...testPlace('lodge'), name: 'Sea Lodge' }]])
  const items = [
    testItem('a', 'stay', '2030-01-01', '2030-01-03', { title: '', placeId: 'inn', status: 'locked' }),
    testItem('b', 'stay', '2030-01-03', '2030-01-04', { title: '', placeId: 'inn' }),
    testItem('c', 'stay', '2030-01-06', '2030-01-07', { title: '', placeId: 'lodge' }),
    testItem('dinner', 'food', '2030-01-02 19:00'),
  ]
  const bases = tripBases('2030-01-01', '2030-01-07', items, places)
  expect(bases.map((b) => [b.from, b.nights, b.name, b.town, b.status])).toEqual([
    ['2030-01-01', 3, 'Hill Inn', 'Testville', 'locked'],
    ['2030-01-04', 2, '', '', undefined],
    ['2030-01-06', 1, 'Sea Lodge', '', 'tentative'],
  ])
})

it('prefers the booked hotel when two cover a night, and has nothing to say about a day trip', () => {
  const items = [testItem('maybe', 'stay', '2030-01-01', '2030-01-02'), testItem('booked', 'stay', '2030-01-01', '2030-01-02', { status: 'locked' })]
  expect(tripBases('2030-01-01', '2030-01-02', items, new Map())[0].name).toBe('booked')
  expect(tripBases('2030-01-01', '2030-01-01', items, new Map())).toEqual([])
})
