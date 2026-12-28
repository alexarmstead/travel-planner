import { expect, it } from 'vitest'
import { carryDays, daysFrom } from './carry'
import { tripDays } from './dates'

const days = tripDays('2030-03-29', '2030-04-15')

it('shows three days on a phone and up to seven beside the map', () => {
  expect(carryDays(days, '2030-03-29', false)).toEqual({ from: '2030-03-29', count: 3 })
  expect(carryDays(days, '2030-04-06', true)).toEqual({ from: '2030-04-05', count: 7 })
  expect(carryDays(days.slice(0, 5), '2030-03-30', true)).toEqual({ from: '2030-03-29', count: 5 })
})

it('ends on the last day of the trip, and always holds the day asked for', () => {
  const { from, count } = carryDays(days, '2030-04-15', true)
  expect(daysFrom(from, count).at(-1)).toBe('2030-04-15')
  for (const wide of [true, false]) for (const day of days) {
    const shown = carryDays(days, day, wide)
    expect(daysFrom(shown.from, shown.count)).toContain(day)
  }
})

it('fills up to three days for a shorter trip, and starts on a day outside the trip when asked for one', () => {
  expect(carryDays(['2030-01-01'], '2030-01-01', true)).toEqual({ from: '2030-01-01', count: 3 })
  expect(carryDays(days, '2030-03-20', false)).toEqual({ from: '2030-03-20', count: 3 })
})
