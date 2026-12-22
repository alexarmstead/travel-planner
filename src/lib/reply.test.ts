import { expect, it } from 'vitest'
import { freeStretches, takenOn } from './gaps'
import { dayIn, localReply, starters, toRemember } from './reply'
import { candidates, dayInfos } from './suggest'
import { testItem, testPlace } from './testItems'

const days = ['2030-01-01', '2030-01-02', '2030-01-03']
const places = [
  { ...testPlace('inn', 1), category: 'stay' as const }, { ...testPlace('Bistro', 1.01), category: 'food' as const },
  { ...testPlace('Cellar', 1.02), category: 'winery' as const }, { ...testPlace('Beach', 1.05), category: 'activity' as const },
]
const map = new Map(places.map((p) => [p.id, p]))
const items = [testItem('inn', 'stay', '2030-01-01', '2030-01-04', { placeId: 'inn' }), testItem('walk', 'activity', '2030-01-02 09:00', '2030-01-02 20:00')]
const taken = takenOn(items, days, map)
const gaps = freeStretches(taken)
const waiting = candidates(places, items)
const checks = [{ id: 'a', kind: 'reservation' as const, action: 'item' as const, date: '2030-01-02', text: 'No reservation yet at X' }, { id: 'b', kind: 'shut' as const, action: 'item' as const, date: '2030-01-02', text: 'X is closed' }]
const say = (text: string, more = {}) => localReply(text, { days: dayInfos(items, days, map, (i) => i.title), places: waiting, taken, checks, gaps, today: '2029-12-01', ...more })

it('keeps what is to be remembered', () => {
  expect(toRemember('Remember: no wineries before noon ')).toBe('No wineries before noon')
  expect(toRemember('remember that - quiet mornings')).toBe('Quiet mornings')
  expect(toRemember('Do you remember: the beach?')).toBeUndefined()
  expect(toRemember('Remember the milk')).toBeUndefined()
})

it('knows which day is meant', () => {
  const day = (text: string, today = '2030-01-02') => dayIn(text, days, today)
  expect([day('Plan Tuesday'), day('dinner on thu'), day('Jan 2 please'), day('tomorrow?'), day('tonight'), day('Jan 9'), day('a sunny day')]).toEqual([days[0], days[2], days[1], days[2], days[1], undefined, undefined])
})

it('answers without the assistant: a plan, the free time, or what needs a look', () => {
  expect(say('Suggest a plan')!.picks).toHaveLength(3)
  expect(say('Plan Thursday')!.picks.every((p) => p.date === days[2])).toBe(true)
  expect(say('Fit in Beach')!.picks.map((p) => p.placeId)).toEqual(['Beach'])
  expect(say('Find dinner for Tuesday')!.picks).toMatchObject([{ placeId: 'Bistro', date: days[0], time: '19:00' }])
  expect(say('When are we free on Tuesday?')).toMatchObject({ text: 'Tue, Jan 1: free 9:00 AM – 9:30 PM', picks: [] })
  expect(say('Is anything missing?')).toEqual({ text: 'Worth a look:\nWed, Jan 2: No reservation yet at X', picks: [], guess: false })
  expect(say('Hello there')).toMatchObject({ guess: true })
  expect(say('Hello there', { checks: [], gaps: [] })).toBeUndefined()
})

it('offers things to ask from the trip as it is', () => {
  const trip = { days, day: '', today: '2029-12-01', places: waiting, taken, gaps, movable: 3 }
  expect(starters(trip)).toEqual(['Suggest a plan', 'Plan Tuesday', 'Fit in Beach', 'Find dinner for Tuesday'])
  expect(starters({ ...trip, day: days[1], places: [] })).toEqual(['Move things closer together'])
})
