import { expect, it } from 'vitest'
import { newCode, parseEmail, parseNames } from './people'

it('splits traveler names', () => {
  expect(parseNames(' Ada,  Grace , ')).toEqual(['Ada', 'Grace'])
  expect(parseNames('')).toEqual([])
})

it('normalizes emails and rejects anything else', () => {
  expect(parseEmail(' Someone@Example.com ')).toBe('someone@example.com')
  expect(parseEmail('someone@example')).toBeNull()
  expect(parseEmail('a@example.com, b@example.com')).toBeNull()
})

it('makes a new long code each time, safe in an address', () => {
  expect(newCode()).toMatch(/^[0-9a-f]{32}$/)
  expect(newCode()).not.toBe(newCode())
})
