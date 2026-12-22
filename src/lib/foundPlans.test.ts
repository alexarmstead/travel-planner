import { expect, it } from 'vitest'
import { planFields, planName, toReadPlan, typeOf, wholePlan, type FoundPlan } from './foundPlans'
import { readQuick } from './quickText'
import { testPlace, when } from './testItems'

const days = ['2030-01-01', '2030-01-02', '2030-01-03']
const plan = (more: Partial<FoundPlan>): FoundPlan => ({ ...wholePlan({}), type: 'activity', ...more })
const table = { ...testPlace('Long Table'), category: 'food' as const }

it('keeps the code, the notes and the length of a booking', () => {
  const fields = planFields(plan({ type: 'food', title: 'Dinner', time: '19:30', confirmation: 'ABC123', notes: 'For 2 people', atPlace: table }), days[1], [])
  expect(fields).toMatchObject({ type: 'food', title: '', placeId: 'Long Table', confirmation: 'ABC123', notes: 'For 2 people', reserved: true })
  expect([fields.start.time, fields.end.time]).toEqual(['19:30', '21:00'])
})

it('titles a plan without a place, and ignores a time that is none', () =>
  expect(planFields(plan({ title: 'Cooking class', time: 'evening' }), days[0], [])).toMatchObject({ title: 'Cooking class', placeId: '', start: { time: '' } }))

it('gives a flight its airports, and an earlier arrival the next day', () => {
  const [from, to] = [testPlace('A', 48.86, 2.35), testPlace('B', 35.68, 139.76)]
  const flight = planFields(plan({ type: 'flight', flightNumber: 'XX 1', time: '13:00', endTime: '09:00', atPlace: from, toPlace: to }), days[0], [])
  expect(flight).toMatchObject({ title: '', placeId: 'A', toPlaceId: 'B', start: when('2030-01-01 13:00', 'Europe/Paris'), end: when('2030-01-02 09:00', 'Asia/Tokyo') })
  // Without an arrival there is none to make up.
  expect(planFields(plan({ type: 'flight', flightNumber: 'XX 1', time: '13:00' }), days[0], []).end.time).toBe('')
})

it('covers the nights of a stay', () => {
  expect(planFields(plan({ type: 'stay', title: 'Inn', endDate: '2030-01-03' }), days[0], []).end.date).toBe('2030-01-03')
  expect(planFields(plan({ type: 'stay', title: 'Inn' }), days[0], []).end.date).toBe('2030-01-02')
})

it('understands other words for a type', () => {
  const types = [{ type: 'Restaurant' }, { type: 'hotel' }, { type: '', title: 'Hill Winery' }, { type: 'reservation', flightNumber: 'XX 1' }, { type: 'event' }, { type: 'food' }]
  expect(types.map((t) => typeOf(wholePlan(t)))).toEqual(['food', 'stay', 'winery', 'flight', 'activity', 'food'])
})

it('turns typed words into a plan', () => {
  const read = toReadPlan(readQuick('flight XX 12 SFO to JFK 1/2 9:15', days, days[0]))
  expect(read).toMatchObject({ type: 'flight', from: 'SFO', to: 'JFK', date: '2030-01-02', time: '09:15', flightNumber: 'XX 12', place: '' })
  expect(planName({ ...read, type: 'flight' })).toBe('XX 12')
  expect(toReadPlan(readQuick('Long Table for 2', days, days[0])).notes).toBe('For 2 people')
})
