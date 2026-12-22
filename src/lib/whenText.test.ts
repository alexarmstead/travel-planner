import { expect, it } from 'vitest'
import { testItem } from './testItems'
import { whenText } from './whenText'

it('says when a plan is, in a line', () => {
  expect(whenText(testItem('a', 'food', '2030-01-04 19:00', '2030-01-04 20:30'))).toBe('Fri, Jan 4, 7:00 PM to 8:30 PM')
  expect(whenText(testItem('a', 'food', '2030-01-04'))).toBe('Fri, Jan 4')
  expect(whenText(testItem('a', 'flight', '2030-01-04 22:00', '2030-01-05 06:00'))).toBe('Fri, Jan 4, 10:00 PM to Sat, Jan 5, 6:00 AM')
  expect(whenText(testItem('a', 'stay', '2030-01-04 15:00', '2030-01-06'))).toBe('Fri, Jan 4 to Sun, Jan 6 (2 nights)')
})
