import { expect, it } from 'vitest'
import { freeStretches, takenOn } from './gaps'
import { testItem } from './testItems'

const days = ['2030-01-01', '2030-01-02', '2030-01-03']
const free = (items: ReturnType<typeof testItem>[], dates = days) => freeStretches(takenOn(items, dates, new Map(), { startDate: days[0], endDate: days[2] })).map((g) => `${g.date.slice(8)} ${g.from}-${g.to}`)

it('finds stretches of two hours or more between plans', () => {
  const items = [
    testItem('hotel', 'stay', '2030-01-02 15:00', '2030-01-03 11:00'),
    testItem('walk', 'activity', '2030-01-02 10:00', '2030-01-02 12:00'),
    testItem('tasting', 'winery', '2030-01-02 11:30', '2030-01-02 13:30'),
    testItem('drinks', 'cocktails', '2030-01-02 15:00'),
    testItem('someday', 'activity', '2030-01-02'),
    testItem('dinner', 'food', '2030-01-02 19:45', '2030-01-02 21:15'),
  ]
  expect(free(items, ['2030-01-02'])).toEqual(['02 16:00-19:45'])
  expect(free([])).toEqual(['01 09:00-21:30', '02 09:00-21:30', '03 09:00-21:30'])
})

it('does not count the time before landing, or from the way to the airport on', () => {
  const items = [testItem('in', 'flight', '2030-01-01 08:00', '2030-01-01 14:00'), testItem('out', 'flight', '2030-01-03 16:00', '2030-01-03 23:00')]
  expect(free(items)).toEqual(['01 14:00-21:30', '02 09:00-21:30', '03 09:00-14:00'])
})
