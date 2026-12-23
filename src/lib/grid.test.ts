import { describe, expect, it } from 'vitest'
import { tripDays, weekdayIndex } from './dates'
import { layoutBars, layoutBlocks, resizeItem, tripWeeks, visibleDays } from './grid'
import { testItem, when } from './testItems'

const days = tripDays('2030-01-01', '2030-01-18')

it('picks the days for each view', () => {
  expect(visibleDays(days, days[9], 'day')).toEqual([days[9]])
  expect(visibleDays(days, days[17], 'agenda')).toEqual(days)
  expect(visibleDays(days, days[17], 'trip')).toEqual(days)
})

it('shows a week from Monday to Sunday, whatever day the trip starts', () => {
  // The trip starts on Tuesday, January 1, 2030.
  expect(visibleDays(days, days[0], 'week')).toEqual(tripDays('2029-12-31', '2030-01-06'))
  expect(visibleDays(days, days[9], 'week')).toEqual(tripDays('2030-01-07', '2030-01-13'))
  expect(weekdayIndex(visibleDays(days, days[9], 'week')[5])).toBe(5)
})

it('keeps Saturday and Sunday together in three days', () => {
  // Thursday would end on Saturday, so it starts a day earlier.
  expect(visibleDays(days, '2030-01-03', '3day')).toEqual(tripDays('2030-01-02', '2030-01-04'))
  expect(visibleDays(days, '2030-01-04', '3day')).toEqual(tripDays('2030-01-04', '2030-01-06'))
  expect(visibleDays(days, '2030-01-06', '3day')).toEqual(tripDays('2030-01-05', '2030-01-07'))
  expect(visibleDays(days, days[17], '3day')).toEqual(days.slice(15))
})

it('shows the trip from its first day, seven days at a time', () => {
  // A trip of five days is all there, starting on its first day and not on a Monday.
  const short = days.slice(0, 5)
  expect(visibleDays(short, short[3], '7day')).toEqual(short)
  expect(visibleDays(short, '', '7day')).toEqual(short)
  // A longer one shows the seven that hold the focused day, counted from the first.
  expect(visibleDays(days, days[2], '7day')).toEqual(days.slice(0, 7))
  expect(visibleDays(days, days[9], '7day')).toEqual(days.slice(7, 14))
  expect(visibleDays(days, days[17], '7day')).toEqual(days.slice(14))
})

it('lays the whole trip out in weeks', () => {
  const weeks = tripWeeks(days)
  expect(weeks).toHaveLength(3)
  expect(weeks[0][0]).toBe('2029-12-31')
  expect(weeks[2][6]).toBe('2030-01-20')
})

it('stacks bars only where they overlap and clips them to the view', () => {
  const bars = layoutBars(
    [
      testItem('a', 'stay', '2029-12-30', '2030-01-03'),
      testItem('b', 'stay', '2030-01-03', '2030-01-06'),
      testItem('f', 'flight', '2030-01-02 22:00', '2030-01-03 08:00'),
      testItem('later', 'stay', '2030-01-12', '2030-01-13'),
    ],
    days.slice(0, 7),
  )
  expect(bars.map((b) => [b.item.id, b.from, b.to, b.lane])).toEqual([['a', 0, 1, 0], ['f', 1, 2, 1], ['b', 2, 4, 0]])
})

describe('blocks', () => {
  it('puts overlapping plans side by side and the rest full width', () => {
    const at = (id: string, from: string, to: string) => testItem(id, 'activity', `${days[0]} ${from}`, `${days[0]} ${to}`)
    const blocks = layoutBlocks([at('a', '09:00', '11:00'), at('b', '10:00', '12:00'), at('c', '11:00', '12:00'), at('d', '13:00', '14:00')], days[0])
    expect(blocks.map((b) => [b.item.id, b.top, b.column, b.columns])).toEqual([
      ['a', 540, 0, 2], ['b', 600, 1, 2], ['c', 660, 0, 2], ['d', 780, 0, 1],
    ])
  })
  it('gives open-ended plans an hour, inside the day', () => {
    expect(layoutBlocks([testItem('a', 'food', `${days[0]} 19:00`)], days[0])[0].height).toBe(60)
    expect(layoutBlocks([testItem('a', 'food', `${days[0]} 23:45`)], days[0])[0].height).toBe(15)
  })
})

it('resizes stays by night and plans by minute, never below the minimum', () => {
  const stay = testItem('s', 'stay', '2030-01-01', '2030-01-03')
  expect(resizeItem(stay, 2, 0).date).toBe('2030-01-05')
  expect(resizeItem(stay, -9, 0).date).toBe('2030-01-02')
  const plan = testItem('p', 'food', '2030-01-01 09:00', '2030-01-01 10:00')
  expect(resizeItem(plan, 0, 45)).toEqual(when('2030-01-01 10:45'))
  expect(resizeItem(plan, 0, -300)).toEqual(when('2030-01-01 09:15'))
  expect(resizeItem(testItem('o', 'food', '2030-01-01 09:00'), 0, 30)).toEqual(when('2030-01-01 10:30'))
})
