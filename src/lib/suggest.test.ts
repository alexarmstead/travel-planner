import { expect, it } from 'vitest'
import { candidates, dayInfos, fallbackPicks, readPicks, suggestRequest } from './suggest'
import { testItem, testPlace } from './testItems'

const place = (id: string, lat: number, category: 'food' | 'winery' | 'stay' | 'cocktails' | 'activity') => ({ ...testPlace(id, lat), category })
const places = [place('inn', 1, 'stay'), place('lodge', 2, 'stay'), place('bistro', 1.01, 'food'), place('cellar', 2.02, 'winery'), place('bar', 1.02, 'cocktails'), place('spare', 5, 'stay')]
const map = new Map(places.map((p) => [p.id, p]))
const items = [
  testItem('inn', 'stay', '2030-01-01', '2030-01-02', { placeId: 'inn' }),
  testItem('lodge', 'stay', '2030-01-02', '2030-01-03', { placeId: 'lodge' }),
  testItem('walk', 'activity', '2030-01-02 19:00'),
]
const days = dayInfos(items, ['2030-01-01', '2030-01-02'], map, (i) => i.title)
const wanted = candidates(places, items)

it('knows where each day is based and what is planned', () => {
  expect(days.map((d) => [d.base, d.at?.lat, d.plans])).toEqual([['inn', 1, []], ['lodge', 2, [{ time: '19:00', title: 'walk' }]]])
})

it('offers saved places that are not planned, leaving hotels out', () => {
  expect(wanted.map((p) => p.id)).toEqual(['cellar', 'bistro', 'bar'])
  const { places: sent } = suggestRequest(days, wanted)
  expect(sent[0]).toMatchObject({ id: 'p1', name: 'cellar', kind: 'Winery' })
  expect(sent[0].near[0].date).toBe('2030-01-02')
})

it('keeps only answers it can check', () => {
  const raw = [
    { id: 'p2', date: '2030-01-01', time: '19:00', reason: 'Near the inn' },
    { id: 'p2', date: '2030-01-02', time: '12:00', reason: 'again' },
    { id: 'p9', date: '2030-01-01', time: '10:00', reason: 'no such place' },
    { id: 'p1', date: '2031-01-01', time: '10:00', reason: 'no such day' },
    { id: 'p3', date: '2030-01-01', time: '7pm', reason: 5 },
  ]
  expect(readPicks(raw, days, wanted)).toEqual([
    { placeId: 'bar', date: '2030-01-01', time: '', reason: '5' },
    { placeId: 'bistro', date: '2030-01-01', time: '19:00', reason: 'Near the inn' },
  ])
  expect(readPicks('nonsense', days, wanted)).toEqual([])
})

it('falls back to the nearest day, at a time that suits the kind of place', () => {
  expect(fallbackPicks(days, wanted).map((p) => [p.placeId, p.date, p.time])).toEqual([
    ['bar', '2030-01-01', '17:30'], ['bistro', '2030-01-01', '19:00'], ['cellar', '2030-01-02', '13:00'],
  ])
  const dinner = place('grill', 2.01, 'food')
  expect(fallbackPicks(days, [dinner])[0]).toMatchObject({ date: '2030-01-02', time: '12:30' })
})
