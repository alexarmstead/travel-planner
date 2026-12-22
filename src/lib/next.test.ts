import { expect, it } from 'vitest'
import { countdown, leaveBy, nextPlan } from './next'
import { testItem } from './testItems'

const items = [
  testItem('inn', 'stay', '2030-01-02 15:00', '2030-01-04'),
  testItem('lunch', 'food', '2030-01-02 12:30'),
  testItem('tasting', 'winery', '2030-01-02 15:00'),
  testItem('hike', 'activity', '2030-01-03 09:00'),
]
const at = (text: string) => Date.parse(`${text}:00Z`)

it('knows what is next today, and gives a few minutes of grace', () => {
  expect(nextPlan(items, at('2030-01-02T08:00'))?.id).toBe('lunch')
  expect(nextPlan(items, at('2030-01-02T12:40'))?.id).toBe('lunch')
  expect(nextPlan(items, at('2030-01-02T12:50'))?.id).toBe('tasting')
  expect(nextPlan(items, at('2030-01-02T20:00'))).toBeUndefined()
  expect(leaveBy(items[2], 25)).toBe('2:35 PM')
})

it('counts down to a trip, then counts its days', () => {
  const say = (today: string) => countdown('2030-03-10', '2030-03-13', today)
  expect(['2030-03-09', '2030-03-01', '2030-01-10', '2029-06-01', '2030-03-10', '2030-03-13', '2030-03-14'].map(say))
    .toEqual(['Tomorrow', 'In 9 days', 'In 8 weeks', 'In 9 months', 'Day 1 of 4', 'Day 4 of 4', ''])
})
