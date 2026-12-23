import { expect, it } from 'vitest'
import { milesText } from './distance'

it('shows kilometers as miles, with a decimal under ten', () => {
  expect(milesText(1.609344)).toBe('1.0 mi')
  expect(milesText(0.3)).toBe('0.2 mi')
  expect(milesText(14)).toBe('8.7 mi')
  expect(milesText(40)).toBe('25 mi')
})
