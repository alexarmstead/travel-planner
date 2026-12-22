import { expect, it } from 'vitest'
import { checkLines, tripChecks } from './checks'
import { blankCost } from './costs'
import { planDays } from './items'
import { testItem, testPlace } from './testItems'
import type { Cost, Item } from './types'

const trip = { startDate: '2030-01-01', endDate: '2030-01-04' }
const places = [{ ...testPlace('table'), name: 'Long Table', category: 'food' as const }, { ...testPlace('beach', 1), category: 'activity' as const }, { ...testPlace('inn'), category: 'stay' as const }]
const placeMap = new Map(places.map((p) => [p.id, p]))
const inn = testItem('inn', 'stay', '2030-01-01', '2030-01-04')
const run = (items: Item[], more: Partial<Parameters<typeof tripChecks>[0]> = {}) =>
  tripChecks({ trip, items, days: planDays(trip.startDate, trip.endDate, items), placeMap, costs: [], today: '2029-12-01', ...more })
const fillers = ['01', '02', '03', '04'].map((d) => testItem(`note${d}`, 'note', `2030-01-${d}`, `2030-01-${d}`, { placeId: d === '01' ? 'beach' : '' }))
const calm = [inn, ...fillers]
const seen = (checks: ReturnType<typeof tripChecks>) => checks.map((c) => [c.kind, c.date?.slice(8), c.text])

it('says nothing about a trip in order, except the places still waiting', () => {
  expect(seen(run(calm))).toEqual([['unplaced', undefined, '1 saved place without a day']])
  expect(run(calm, { today: '2030-02-01' })).toEqual([])
})

it('names missing reservations, overlaps, tight ways and shut places, the most urgent first', () => {
  const dinner = testItem('dinner', 'food', '2030-01-03 19:00', '2030-01-03 20:30', { title: '', placeId: 'table' })
  const booked = { ...dinner, id: 'booked', title: 'Lunch', reserved: true, start: { ...dinner.start, date: '2030-01-02' }, end: { ...dinner.end, date: '2030-01-02' } }
  const drinks = testItem('drinks', 'cocktails', '2030-01-03 20:00')
  const items = [...calm, dinner, booked, drinks]
  const tight = [{ itemId: 'drinks', date: '2030-01-02', from: 'here', to: 'there', minutes: 75, gap: 10 }, { itemId: 'dinner', date: '2030-01-03', from: 'a', to: 'b', minutes: 5, gap: -30 }]
  // 2030-01-03 is a Thursday; the table opens on Wednesdays, but not for the whole of lunch.
  const hours = new Map([['table', { text: [], periods: [{ open: { day: 3, hour: 18, minute: 0 }, close: { day: 3, hour: 20, minute: 0 } }] }]])
  expect(seen(run(items, { tight, hours }))).toEqual([
    ['shut', '02', 'Lunch is not open from 7:00 PM to 8:30 PM'],
    ['tight', '02', 'Only 10 min from here to there (takes ~1h 15m)'],
    ['shut', '03', 'Long Table is closed on Thursdays'],
    ['overlap', '03', 'Long Table and drinks overlap'],
    ['reservation', '03', 'No reservation yet at Long Table'],
  ])
  expect(run(items, { today: '2030-01-04' }).map((c) => c.kind)).toEqual([])
  expect(run(items).find((c) => c.kind === 'reservation')).toMatchObject({ itemId: 'dinner', action: 'item', time: '19:00' })
})

it('counts nights without a hotel and days with nothing planned, in runs', () => {
  const flight = testItem('fly', 'flight', '2030-01-01', '2030-01-02', { title: '', flightNumber: 'XX 1' })
  expect(seen(run([flight]))).toEqual([
    ['flight', '01', 'No times yet for XX 1'],
    ['hotel', '02', 'No hotel for 2 nights'],
    ['empty', '03', 'Nothing planned for 2 days'],
    ['unplaced', undefined, '2 saved places without a day'],
  ])
})

it('brings up payments that are overdue or due within two weeks, and keeps them from the assistant', () => {
  const cost = (id: string, dueDate: string, more: Partial<Cost> = {}): Cost => ({ ...blankCost(2, { label: 'Car', payments: { p: { label: '', amount: 5, dueDate, paidDate: '' } } }), id, ...more })
  const costs = [cost('a', '2029-12-10'), cost('b', '2029-11-01', { itemId: 'inn' }), cost('c', '2029-12-20'), cost('d', '2029-11-01', { payments: { p: { label: '', amount: 5, dueDate: '2029-11-01', paidDate: '2029-11-01' } } })]
  const checks = run(calm, { costs })
  expect(seen(checks).slice(0, 2)).toEqual([['payment', '01', 'Payment for inn is overdue'], ['payment', '10', 'Payment for Car is due soon']])
  expect(checks[0]).toMatchObject({ itemId: 'inn', action: 'item' })
  expect(checks[1]).toMatchObject({ costId: 'a', action: 'cost' })
  expect(checkLines(checks)).toEqual(['1 saved place without a day'])
})
