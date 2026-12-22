import { expect, it } from 'vitest'
import { tripDays } from './dates'
import { nearestTimes, openNights, suggestSlots, type SlotContext } from './slots'
import { testItem, testPlace } from './testItems'
import type { Category, Place } from './types'

const place = (id: string, lat: number, category: Category): Place => ({ ...testPlace(id, lat), category })
// A hundredth of a degree is about 1.1 km.
const inn = place('Inn', 1, 'stay')
const table = place('Long Table', 1.004, 'food')
const cellar = place('Cellar', 1.3, 'winery')
const airport = place('Airport', 8, 'transport')
const placeMap = new Map([inn, table, cellar, airport].map((p) => [p.id, p]))
const days = tripDays('2030-01-01', '2030-01-04')
const stay = testItem('stay', 'stay', '2030-01-01', '2030-01-04', { placeId: 'Inn' })
const context = (items = [stay], more: Partial<SlotContext> = {}): SlotContext => ({ items, days, placeMap, today: '2029-06-01', ...more })
const at = (place: Place, c = context()) => suggestSlots(place, c).map((s) => `${s.date.slice(8)} ${s.time}`)

const bistro = place('Bistro', 1.002, 'food')

it('offers the usual time on several days', () => {
  expect(at(bistro)).toEqual(['01 19:00', '02 19:00', '03 19:00', '04 19:00'])
  expect(at(place('Quail Bakery', 1, 'food'))[0]).toBe('01 09:00')
  expect(at(place('Hill Winery', 1, 'winery'))[0]).toBe('01 11:00')
})

it('has one dinner a day, and says what is near', () => {
  const dinner = testItem('d', 'food', '2030-01-01 19:00', '2030-01-01 20:30', { placeId: 'Long Table' })
  const slots = suggestSlots(bistro, context([stay, dinner]))
  expect(slots.filter((s) => s.date === '2030-01-01').map((s) => s.time)).toEqual(['12:30'])
  expect(slots.find((s) => s.date === '2030-01-01')?.reason).toBe('~0.2 km from Long Table')
})

it('prefers the day spent nearby, and leaves time for the way there', () => {
  const tasting = testItem('t', 'winery', '2030-01-03 14:00', '2030-01-03 16:00', { placeId: 'Cellar' })
  const walk = place('River Walk', 1.29, 'activity')
  const [first] = suggestSlots(walk, context([stay, tasting]))
  expect(first).toEqual({ date: '2030-01-03', time: '10:00', reason: '~1.1 km from Cellar' })
  // Two o'clock is taken; four is too close after a tasting that ends at four.
  expect(nearestTimes(walk, '2030-01-03', context([stay, tasting]))).toEqual(['09:00', '10:00', '11:00', '12:00', '17:00'])
  // About an hour's drive away, the hours just before and after go too.
  expect(nearestTimes(place('Far Walk', 1.8, 'activity'), '2030-01-03', context([stay, tasting]))).toEqual(['09:00', '10:00', '11:00'])
})

it('speaks of free time when nothing is close', () => {
  const [slot] = suggestSlots(place('Cape', 1.5, 'activity'), context())
  expect(slot.reason).toBe('Free morning')
})

it('never offers a time that is over', () => {
  const now = context([stay], { today: '2030-01-03', now: '12:40' })
  expect(at(bistro, now)).toEqual(['03 19:00', '04 19:00', '04 12:30'])
  expect(nearestTimes(bistro, '2030-01-03', now)).toEqual(['13:00', '18:00', '18:30', '19:00', '19:30', '20:00'])
  expect(at(bistro, context([stay], { today: '2030-02-01' }))).toEqual([])
})

it('waits for a flight to land', () => {
  const flight = testItem('f', 'flight', '2030-01-01 09:00', '2030-01-01 12:00', { placeId: 'Airport', toPlaceId: 'Cellar' })
  const slots = at(place('Museum', 1.28, 'activity'), context([flight], { days: days.slice(0, 1) }))
  expect(slots).toEqual(['01 14:00', '01 16:00'])
})

it('keeps to known hours', () => {
  // 2030-01-02 is a Wednesday.
  const hours = { periods: [{ open: { day: 3, hour: 17, minute: 0 }, close: { day: 3, hour: 20, minute: 30 } }], text: [] }
  expect(at(bistro, context([stay], { hours }))).toEqual(['02 19:00', '02 17:00'])
  expect(at(bistro, context([stay], { hours: { periods: [], text: [], closedForGood: true } }))).toEqual([])
})

it('stays clear of someone’s own appointments', () =>
  expect(at(bistro, context([stay], { date: '2030-01-02', busyOn: () => [{ time: '18:30', endTime: '20:00' }] }))).toEqual(['02 12:30']))

it('gives several times on one chosen day', () => {
  const slots = at(bistro, context([stay], { date: '2030-01-02' }))
  expect(slots[0]).toBe('02 19:00')
  expect(slots).toHaveLength(3)
})

it('looks for days that suit a given time', () =>
  expect(at(bistro, context([stay], { time: '18:15' }))).toEqual(['01 18:15', '02 18:15', '03 18:15', '04 18:15']))

it('finds the nights without a hotel', () => {
  expect(openNights(context([]))).toEqual({ date: '2030-01-01', nights: 3 })
  const middle = testItem('m', 'stay', '2030-01-02', '2030-01-03', { placeId: 'Inn' })
  expect(openNights(context([middle]))).toEqual({ date: '2030-01-01', nights: 1 })
  expect(openNights(context([middle], { date: '2030-01-03' }))).toEqual({ date: '2030-01-03', nights: 1 })
  expect(openNights(context([stay]))).toEqual({ date: '2030-01-01', nights: 1 })
})
