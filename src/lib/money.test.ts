import { expect, it } from 'vitest'
import { formatMoney, moneyInput, parseMoney } from './money'

it('reads prices as whole cents', () => {
  expect(['1234', '$1,234.5', '0.07', '.5', '19.99', '0', ' '].map(parseMoney)).toEqual([123400, 123450, 7, 50, 1999, 0, null])
  expect(['x', '-5', '1.234', '.', '1.2.3', '123456789'].map(parseMoney)).toEqual(Array(6).fill(undefined))
})
it('shows cents only when there are some', () => {
  expect([123400, 123450, 7, 100000 / 3, -500].map(formatMoney)).toEqual(['$1,234', '$1,234.50', '$0.07', '$333.33', '-$5'])
  expect([null, 123400, 123450].map(moneyInput)).toEqual(['', '1234', '1234.50'])
})
