import { expect, it } from 'vitest'
import { parseEmail, parseNames } from './people'

it('splits traveler names', () => {
  expect(parseNames(' Ada,  Grace , ')).toEqual(['Ada', 'Grace'])
  expect(parseNames('')).toEqual([])
})

it('normalizes emails and rejects anything else', () => {
  expect(parseEmail(' Someone@Example.com ')).toBe('someone@example.com')
  expect(parseEmail('someone@example')).toBeNull()
  expect(parseEmail('a@example.com, b@example.com')).toBeNull()
})
