import { expect, it } from 'vitest'
import { addressTries } from './addressTries'

it('asks for an address in simpler and simpler words', () => {
  expect(addressTries('5 Test Street, Ste F Testville, TS 12345')).toEqual([
    '5 Test Street, Ste F Testville, TS 12345',
    '5 Test Street, Testville, TS 12345',
    'Test Street, Testville, TS 12345',
  ])
  expect(addressTries('Hill Winery, 5 Test St, Suite 200, Testville')).toEqual([
    'Hill Winery, 5 Test St, Suite 200, Testville',
    '5 Test St, Suite 200, Testville',
    '5 Test St, Testville',
    'Test St, Testville',
  ])
  expect(addressTries('5 Test St #4, Testville')).toContain('5 Test St, Testville')
  expect(addressTries('Testville')).toEqual(['Testville'])
  expect(addressTries('  ')).toEqual([])
})
