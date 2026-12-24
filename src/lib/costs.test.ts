import { describe, expect, it } from 'vitest'
import { addUp, balanceOf, isPaid, paidOn, blankCost, blankPayment, costsWith, costSum, groupCosts, isOverdue, listPayments, paymentId, priceMissing, withPayment } from './costs'
import { testItem } from './testItems'
import type { Cost, CostFields, Item } from './types'

const cost = (id: string, more: Partial<CostFields>): Cost => ({ ...blankCost(2, { label: id, ...more }), id })
const pay = (amount: number | null, paidDate = '', dueDate = '') => ({ ...blankPayment(''), amount, paidDate, dueDate })
const mapOf = (...items: Item[]) => new Map(items.map((i) => [i.id, i]))

it('gives both figures from either one', () => {
  expect(costSum({ amount: 150000, basis: 'perPerson', people: 2 })).toEqual({ total: 300000, each: 150000 })
  expect(costSum({ amount: 150000, basis: 'total', people: 2 })).toEqual({ total: 150000, each: 75000 })
  expect(costSum({ amount: null, basis: 'total', people: 2 })).toEqual({ total: 0, each: 0 })
  expect(costSum({ amount: 100, basis: 'total', people: 0 }).each).toBe(100)
})

it('adds shares without losing cents', () => {
  const thirds = Array.from({ length: 3 }, (_, i) => cost(`${i}`, { amount: 1000, people: 3 }))
  expect(Math.round(addUp(thirds).each)).toBe(1000)
})

it('takes only paid payments off the balance', () => {
  const trip = cost('package', { amount: 1000000, basis: 'perPerson', payments: { a: pay(500000, '2030-01-01'), b: pay(200000) } })
  expect(balanceOf(trip)).toBe(1500000)
  expect(balanceOf({ ...trip, amount: null })).toBe(0)
})

describe('status', () => {
  const dinner = testItem('dinner', 'food', '2030-01-02')
  const costs = [cost('linked', { itemId: 'dinner', amount: 5000 }), cost('own', { amount: 7000, status: 'locked' })]
  it('of a linked cost follows its plan', () => {
    const totals = (status: Item['status']) =>
      (['locked', 'tentative'] as const).map((s) => addUp(costsWith(costs, mapOf({ ...dinner, status }), s)).total)
    expect(totals('tentative')).toEqual([7000, 5000])
    expect(totals('locked')).toEqual([12000, 0])
  })
})

it('groups priced costs by type, and lists plans with no price apart', () => {
  const items = [testItem('late', 'stay', '2030-01-05'), testItem('early', 'stay', '2030-01-01'), testItem('fly', 'flight', '2030-01-03'), testItem('free', 'activity', '2030-01-02'), testItem('memo', 'note', '2030-01-01')]
  const costs = [cost('c1', { itemId: 'late', amount: 1 }), cost('c2', { itemId: 'early', amount: 1 }), cost('c3', { itemId: 'fly' }), cost('c4', { itemId: 'free', amount: 0 }), cost('pack', { amount: 9 }), cost('orphan', { itemId: 'gone', amount: 9 })]
  expect(groupCosts(costs, mapOf(...items)).map((g) => [g.group, g.costs.map((c) => c.id)])).toEqual([
    ['stay', ['c2', 'c1']], ['activity', ['c4']], ['other', ['orphan', 'pack']],
  ])
  expect(priceMissing(items, costs).map((i) => i.id)).toEqual(['fly'])
})

it('lists payments by due date and flags the overdue ones', () => {
  const costs = [cost('a', { payments: { p1: pay(1, '', '2030-03-01'), p2: pay(1), p3: pay(1, '2030-01-01', '2030-01-01') } }), cost('b', { payments: { p4: pay(1, '', '2030-02-01') } })]
  const list = listPayments(costs)
  expect(list.map((p) => p.id)).toEqual(['p4', 'p1', 'p2', 'p3'])
  expect(list.map((p) => isOverdue(p, '2030-02-02'))).toEqual([true, false, false, false])
  expect(isOverdue(pay(1, '', '2030-02-02'), '2030-02-02')).toBe(false)
})

it('changes and removes one payment of a draft', () => {
  const one = withPayment(blankCost(2), 'a', { label: 'Deposit' })
  expect(withPayment(one, 'a', { amount: 5 }).payments).toEqual({ a: { ...blankPayment('Deposit'), amount: 5 } })
  expect(withPayment(one, 'a', null).payments).toEqual({})
  expect(paymentId(1_900_000_000_000) < paymentId(1_900_000_000_001)).toBe(true)
})

it('counts a price as paid once it is ticked, and still counts older payments', () => {
  const cost = { ...blankCost(2), amount: 5000, basis: 'perPerson' as const }
  const pay = (amount: number, paidDate = '2030-01-01') => ({ label: '', amount, dueDate: '', paidDate })
  expect([isPaid(undefined), isPaid(cost), paidOn(cost), balanceOf(cost)]).toEqual([false, false, 0, 10000])
  const ticked = { ...cost, paid: true }
  expect([isPaid(ticked), paidOn(ticked), balanceOf(ticked)]).toEqual([true, 10000, 0])
  // A deposit from before the tick is still money paid, but not the whole price.
  const deposit = { ...cost, payments: { a: pay(4000), b: pay(6000, '') } }
  expect([isPaid(deposit), paidOn(deposit), balanceOf(deposit)]).toEqual([false, 4000, 6000])
  expect(isPaid({ ...cost, payments: { a: pay(4000), b: pay(6000) } })).toBe(true)
  expect(isPaid({ ...cost, amount: null, paid: true })).toBe(false)
})
