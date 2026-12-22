import { expect, it } from 'vitest'
import { takenOn } from './gaps'
import { overlaps, roughMinutes } from './spans'
import { candidates, clean, currentPicks, dayInfos, fallbackPicks, movable, readMoves, readPicks, suggestRequest, withoutClashes } from './suggest'
import { testItem, testPlace } from './testItems'
import { toMinutes } from './times'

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
  expect(days.map((d) => [d.base, d.at?.lat, d.plans])).toEqual([['inn', 1, []], ['lodge', 2, [{ time: '19:00', title: 'walk', itemId: 'walk' }]]])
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
  expect(currentPicks([{ placeId: 'bistro', date: '2030-01-01', time: '19:00', reason: 'r' }, { placeId: 'gone', date: '', time: '', reason: '' }], wanted)).toEqual([{ id: 'p2', date: '2030-01-01', time: '19:00', reason: 'r' }])
})

it('never suggests a time when the place is shut', () => {
  const open = (day: number, from: number, to: number) => ({ open: { day, hour: from, minute: 0 }, close: { day, hour: to, minute: 0 } })
  // 2030-01-01 is a Tuesday. The bistro serves dinner on Wednesday only; the cellar opens 10 to 12 on Tuesday only.
  const hours = new Map([
    ['bistro', { periods: [open(3, 17, 22)], text: [] }],
    ['cellar', { periods: [open(2, 10, 12)], text: [] }],
    ['bar', { periods: [], text: [], closedForGood: true }],
  ])
  const sent = suggestRequest(days, wanted, hours).places
  expect(sent.map((p) => [p.name, p.minutes, p.open])).toEqual([
    ['cellar', 120, { Tuesday: '10:00-12:00', Wednesday: 'closed' }], ['bistro', 90, { Tuesday: 'closed', Wednesday: '17:00-22:00' }], ['bar', 60, { Tuesday: 'closed', Wednesday: 'closed' }],
  ])
  const raw = [
    { id: 'p2', date: '2030-01-01', time: '19:00', reason: 'shut on Tuesday' },
    { id: 'p1', date: '2030-01-01', time: '11:00', reason: 'would run past closing' },
    { id: 'p3', date: '2030-01-02', time: '18:00', reason: 'gone' },
  ]
  expect(readPicks(raw, days, wanted, hours)).toEqual([])
  expect(readPicks([{ id: 'p2', date: '2030-01-02', time: '20:30', reason: 'ok' }], days, wanted, hours)).toHaveLength(1)
  expect(fallbackPicks(days, wanted, hours).map((p) => [p.placeId, p.date, p.time])).toEqual([
    ['cellar', '2030-01-01', '10:00'], ['bistro', '2030-01-02', '20:00'],
  ])
})

it('lets plans on the calendar be moved, unless locked in, booked, or shut at the new time', () => {
  const dinner = testItem('dinner', 'food', '2030-01-02 19:00', '2030-01-02 20:30', { placeId: 'bistro' })
  const all = [...items, dinner, { ...dinner, id: 'locked', status: 'locked' as const }, { ...dinner, id: 'booked', reserved: true }]
  const movers = movable(all, ['2030-01-01', '2030-01-02'])
  expect(movers.map((i) => i.id)).toEqual(['walk', 'dinner'])
  const info = dayInfos(all, ['2030-01-01', '2030-01-02'], map, (i) => i.title)
  const open = (day: number, from: number, to: number) => ({ open: { day, hour: from, minute: 0 }, close: { day, hour: to, minute: 0 } })
  const hours = new Map([['bistro', { periods: [open(2, 17, 22), open(3, 17, 22)], text: [] }]])
  const sent = suggestRequest(info, [], hours, movers)
  expect(sent.planned[1]).toEqual({ id: 'm2', name: 'dinner', kind: 'Restaurant', minutes: 90, date: '2030-01-02', time: '19:00', open: { Tuesday: '17:00-22:00', Wednesday: '17:00-22:00' } })
  expect(sent.days[1].plans.map((p) => 'id' in p && p.id)).toEqual(['m1', false, 'm2', false])
  const raw = [
    { id: 'm2', date: '2030-01-01', time: '20:00', reason: 'asked' },
    { id: 'm2', date: '2030-01-02', time: '18:00', reason: 'twice' },
    { id: 'm1', date: '2030-01-02', time: '19:00', reason: 'no change' },
    { id: 'p1', date: '2030-01-01', time: '18:00', reason: 'not a plan' },
  ]
  expect(readMoves(raw, info, movers, hours)).toEqual([{ itemId: 'dinner', date: '2030-01-01', time: '20:00', reason: 'asked' }])
  expect(readMoves([{ id: 'm2', date: '2030-01-01', time: '21:00', reason: 'past closing' }, { id: 'm2', date: '2030-01-01', time: '', reason: 'no time' }], info, movers, hours)).toEqual([])
})

it('falls back to the nearest day, at a time that suits the kind of place', () => {
  expect(fallbackPicks(days, wanted).map((p) => [p.placeId, p.date, p.time])).toEqual([
    ['bar', '2030-01-01', '17:30'], ['bistro', '2030-01-01', '19:00'], ['cellar', '2030-01-02', '11:00'],
  ])
  const dinner = place('grill', 2.01, 'food')
  expect(fallbackPicks(days, [dinner])[0]).toMatchObject({ date: '2030-01-02', time: '20:00' })
})

it('spreads a full trip over its days without overlaps, with time for the way and cocktails before dinner', () => {
  const at = (id: string, lat: number, category: Parameters<typeof place>[2]) => ({ ...place(id, lat, category), lng: 0 })
  const spots = [
    at('inn', 0, 'stay'), ...[1, 2, 3, 4, 5].map((n) => at(`w${n}`, n / 20, 'winery')), at('grill', 0.01, 'food'), at('cafe', 0.02, 'food'), at('lounge', 0.01, 'cocktails'),
  ]
  const byId = new Map(spots.map((p) => [p.id, p]))
  const plans = [testItem('inn', 'stay', '2030-01-01', '2030-01-03', { placeId: 'inn' }), testItem('tour', 'activity', '2030-01-01 13:00', '2030-01-01 14:30')]
  const dates = ['2030-01-01', '2030-01-02']
  const info = dayInfos(plans, dates, byId, (i) => i.title)
  const taken = takenOn(plans, dates, byId)
  const picks = fallbackPicks(info, candidates(spots, plans), undefined, taken)
  expect(picks).toHaveLength(8)
  for (const date of dates) {
    const today = picks.filter((p) => p.date === date).map((p) => {
      const { category } = byId.get(p.placeId)!
      const from = toMinutes(p.time)
      return { from, to: from + (category === 'winery' ? 120 : category === 'food' ? 90 : 60), at: byId.get(p.placeId), category }
    })
    expect(today.filter((p) => p.category === 'winery').length).toBeLessThanOrEqual(date === dates[0] ? 2 : 3)
    today.forEach((p, i) => {
      for (const s of taken.get(date)!) expect(overlaps(p, s)).toBe(false)
      if (i) expect(p.from - today[i - 1].to).toBeGreaterThanOrEqual(roughMinutes(today[i - 1].at, p.at))
    })
  }
  const evening = picks.filter((p) => ['lounge', 'grill'].includes(p.placeId))
  if (evening[0].date === evening[1].date) expect(evening.map((p) => p.placeId)).toEqual(['lounge', 'grill'])
})

it('leaves out answers that run into fixed plans or each other', () => {
  const dinner = testItem('dinner', 'food', '2030-01-02 17:00', '2030-01-02 18:30')
  const all = [...items, dinner]
  const dates = ['2030-01-01', '2030-01-02']
  const pick = (placeId: string, date: string, time: string) => ({ placeId, date, time, reason: '' })
  const run = (picks: ReturnType<typeof pick>[], moves: { itemId: string; date: string; time: string; reason: string }[] = []) => {
    const { picks: p, moves: m, clashes } = withoutClashes(picks, moves, all, dates, map, (id) => map.get(id))
    return [p.map((x) => x.placeId), m.map((x) => x.itemId), clashes]
  }
  // The walk is at 19:00 on the second day.
  expect(run([pick('bistro', '2030-01-02', '19:30'), pick('bar', '2030-01-02', '20:00'), pick('cellar', '2030-01-02', '20:30')])).toEqual([['bar'], [], 2])
  // Moving the walk frees its hour; two moves onto the same hour do not both go, and the one left out is in the way again.
  const move = (itemId: string, date: string, time: string) => ({ itemId, date, time, reason: '' })
  expect(run([pick('bistro', '2030-01-02', '19:30')], [move('walk', '2030-01-01', '10:00')])).toEqual([['bistro'], ['walk'], 0])
  expect(run([pick('bar', '2030-01-02', '19:00')], [move('dinner', '2030-01-01', '10:00'), move('walk', '2030-01-01', '10:30')])).toEqual([[], ['dinner'], 2])
})

it('tells a newer Worker more, but no prices, emails, confirmation numbers or Google ids', () => {
  expect(clean('Ask for Ana, ana@example.com, paid $120.50. Confirmation #AB12CD. Table for 4')).toBe('Ask for Ana, paid . Table for 4')
  expect(clean('No reservation needed before 12')).toBe('No reservation needed before 12')
  const bistro = { ...map.get('bistro')!, address: '1 Example St', notes: 'Patio. Booking ref: XY9876', googleId: 'secret-id' }
  const walk = items[2]
  const sent = suggestRequest(days, [bistro], undefined, [walk], {
    trip: { name: 'Test', travelerNames: ['Ada'], notes: 'Paid 300 USD' }, items: new Map(items.map((i) => [i.id, i])), places: map, gaps: [], checks: ['x'], ideas: true,
  })
  expect(sent.places[0]).toMatchObject({ address: '1 Example St', notes: 'Patio.' })
  expect(sent.days[1].plans).toEqual([{ time: '19:00', title: 'walk', id: 'm1', minutes: 60, kind: 'Activity', status: 'tentative' }])
  expect(sent).toMatchObject({ trip: { name: 'Test', travelers: ['Ada'], notes: 'Paid' }, checks: ['x'], ideas: true })
  expect(JSON.stringify(sent)).not.toMatch(/secret-id|XY9876|300/)
})
