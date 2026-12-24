import { describe, expect, it } from 'vitest'
import { testItem, testPlace, when } from './testItems'
import { dayLegs, wayBack, homeDrive, homePlace, homeTime, isTight, kmBetween, modeOf, parseOwnMinutes, routeId, transferRoutes, travelText } from './travel'
import type { Item } from './types'

// About 1.1 km apart for each 0.01 of latitude.
const places = new Map(
  [testPlace('hotel', 1), testPlace('inn', 2), testPlace('cafe', 1.01), testPlace('museum', 1.05), testPlace('port', 1.2), testPlace('far', 9)].map((p) => [p.id, p]),
)
const ways = (items: Item[], day: string) => dayLegs(items, day, places).map((l) => `${l.from.id}>${l.to.id}`)
const at = (placeId: string, toPlaceId = '') => ({ placeId, toPlaceId })
const hotel = testItem('hotel', 'stay', '2030-01-01', '2030-01-03', at('hotel'))
const inn = testItem('inn', 'stay', '2030-01-03', '2030-01-04', at('inn'))

describe('the ways to travel on a day', () => {
  it('start at last night’s stay and end at tonight’s', () => {
    const items = [hotel, inn, testItem('a', 'food', '2030-01-02', undefined, at('cafe')), testItem('b', 'activity', '2030-01-03', undefined, at('museum'))]
    expect(ways(items, '2030-01-01')).toEqual([])
    expect(ways(items, '2030-01-02')).toEqual(['hotel>cafe', 'cafe>hotel'])
    expect(ways(items, '2030-01-03')).toEqual(['hotel>museum', 'museum>inn'])
    expect(dayLegs(items, '2030-01-03', places).map((l) => l.edge)).toEqual(['out', undefined])
    expect(ways(items, '2030-01-04')).toEqual([])
  })
  it('stop at a timed check-in and come back at night', () => {
    const items = [
      testItem('a', 'activity', '2030-01-01 10:00', undefined, at('museum')),
      { ...hotel, start: when('2030-01-01 15:00') },
      testItem('b', 'food', '2030-01-01 19:00', undefined, at('cafe')),
    ]
    expect(ways(items, '2030-01-01')).toEqual(['museum>hotel', 'hotel>cafe', 'cafe>hotel'])
    expect(dayLegs(items, '2030-01-01', places).map((l) => l.edge)).toEqual([undefined, undefined, 'back'])
  })
  it('end with the way back to tonight’s hotel, after the last plan', () => {
    const dinner = testItem('a', 'food', '2030-01-02 19:00', undefined, at('cafe'))
    const back = (items: Item[], day: string) => {
      const leg = wayBack(dayLegs(items, day, places))
      return leg && `${leg.from.id}>${leg.to.id}`
    }
    // A hotel checked into the day before, one checked into this afternoon, and none on the last day.
    expect(back([hotel, inn, dinner], '2030-01-02')).toBe('cafe>hotel')
    expect(back([{ ...hotel, start: when('2030-01-02 15:00') }, dinner], '2030-01-02')).toBe('cafe>hotel')
    expect(back([hotel, inn, testItem('b', 'activity', '2030-01-04 10:00', undefined, at('museum'))], '2030-01-04')).toBeUndefined()
    // A day spent at the hotel has no way back to it.
    expect(back([hotel], '2030-01-02')).toBeUndefined()
    // Of two possible hotels, the booked one.
    const other = { ...testItem('other', 'stay', '2030-01-01', '2030-01-03', at('inn')), status: 'locked' as const }
    expect(back([hotel, other, dinner], '2030-01-02')).toBe('cafe>inn')
  })
  it('go on from the arrival place, and never into a landing flight or out of one in the air', () => {
    const flight = testItem('f', 'flight', '2030-01-03 22:00', '2030-01-04 08:00', at('port', 'far'))
    const items = [hotel, flight, testItem('m', 'activity', '2030-01-04 12:00', undefined, at('museum'))]
    expect(ways(items, '2030-01-03')).toEqual(['hotel>port'])
    expect(ways(items, '2030-01-04')).toEqual(['far>museum'])
  })
  it('do not guess where a flight with no arrival place ends', () => {
    const flight = testItem('f', 'flight', '2030-01-02 09:00', '2030-01-02 11:00', at('port'))
    expect(ways([flight, testItem('m', 'activity', '2030-01-02 12:00', undefined, at('museum'))], '2030-01-02')).toEqual([])
  })
  it('skip plans without a place and stops at the same spot', () => {
    const items = [testItem('a', 'food', '2030-01-02', undefined, at('cafe')), testItem('n', 'note', '2030-01-02'), testItem('b', 'food', '2030-01-02', undefined, at('cafe')), testItem('c', 'food', '2030-01-02', undefined, at('museum'))]
    expect(ways(items, '2030-01-02')).toEqual(['cafe>museum'])
  })
  it('go to each of two possible stays, not from one to the other', () => {
    const other = testItem('other', 'stay', '2030-01-01', '2030-01-02', at('inn'))
    expect(ways([hotel, other, testItem('a', 'food', '2030-01-01', undefined, at('cafe'))], '2030-01-01')).toEqual(['cafe>hotel', 'cafe>inn'])
  })
})

describe('Tight', () => {
  const gaps = (...items: Item[]) => dayLegs(items, '2030-01-02', places).map((l) => l.gap)
  const first = testItem('a', 'food', '2030-01-02 09:00', undefined, { ...at('cafe'), end: when('2030-01-02 10:00') })
  const second = testItem('b', 'activity', '2030-01-02 10:20', undefined, at('museum'))
  it('compares the gap between two timed plans with the travel time', () => {
    const [leg] = dayLegs([first, second], '2030-01-02', places)
    expect(leg.gap).toBe(20)
    expect([isTight(leg, 21), isTight(leg, 20), isTight(leg, undefined)]).toEqual([true, false, false])
  })
  it('needs both times, and counts from the start of a plan with no end', () => {
    expect(gaps(first, { ...second, start: when('2030-01-02') })).toEqual([null])
    expect(gaps({ ...first, end: when('2030-01-02') }, second)).toEqual([80])
  })
  it('counts time taken by a plan with no place, but not across an untimed stop', () => {
    const call = testItem('c', 'note', '2030-01-02 10:05', undefined, { end: when('2030-01-02 10:15') })
    expect(gaps(first, call, second)).toEqual([5])
  })
  it('never judges a check-in', () => {
    const stay = testItem('s', 'stay', '2030-01-02 10:05', '2030-01-03', at('inn'))
    expect(gaps(first, stay)).toEqual([null])
  })
  it('uses real time when a flight changes zones', () => {
    const flight = testItem('f', 'flight', '2030-01-02 09:00', undefined, { ...at('port', 'far'), end: when('2030-01-02 09:30', 'America/New_York') })
    const next = testItem('b', 'activity', '2030-01-02 10:20', undefined, { ...at('museum'), start: when('2030-01-02 10:20', 'America/New_York') })
    expect(gaps(flight, next)).toEqual([50])
  })
})

it('walks under 1.5 km unless told otherwise', () => {
  const [leg] = dayLegs([hotel, testItem('a', 'food', '2030-01-02', undefined, at('cafe'))], '2030-01-02', places)
  expect(kmBetween(leg.from, leg.to)).toBeCloseTo(1.11, 1)
  expect(modeOf(leg)).toBe('walk')
  expect(modeOf({ ...leg, item: { ...leg.item, travel: { hotel_cafe: { mode: 'drive' } } } })).toBe('drive')
  expect(modeOf({ ...leg, to: places.get('museum')! })).toBe('drive')
})

it('draws transfers by road, but not flights', () => {
  const items = [testItem('t', 'transfer', '2030-01-02', undefined, at('port', 'inn')), testItem('f', 'flight', '2030-01-02', undefined, at('inn', 'far'))]
  expect(transferRoutes(items, places).map((r) => r.to.id)).toEqual(['inn'])
})

it('gives a route a new id when a place or the mode changes', () => {
  const id = routeId({ lat: 1, lng: 2 }, { lat: 3, lng: 4 }, 'drive')
  expect(id).toBe('drive_1.00000_2.00000_3.00000_4.00000')
  expect(routeId({ lat: 1, lng: 2.001 }, { lat: 3, lng: 4 }, 'drive')).not.toBe(id)
})

it('writes travel time', () => {
  expect(travelText('drive', null, { minutes: 25, km: 14 })).toBe('~25 min drive · 8.7 mi')
  expect(travelText('walk', undefined, { minutes: 65, km: 4.32 })).toBe('~1h 5m walk · 2.7 mi')
  expect(travelText('drive', 40, { minutes: 25, km: 14 })).toBe('40 min drive')
  expect(travelText('drive', null, undefined)).toBe('')
})

it('reads typed minutes', () => {
  expect(['', '45', '0', '-5', '1.5', 'x', '1441'].map(parseOwnMinutes)).toEqual([null, 45, undefined, undefined, undefined, undefined, undefined])
})

describe('home, where the trip starts and ends', () => {
  const place = homePlace({ name: 'Home', lat: 5, lng: 0, address: '1 Test St' })
  const home = { place, first: '2030-01-01', last: '2030-01-03' }
  const from = (items: Item[], day: string) => dayLegs(items, day, places, home).map((l) => `${l.from.id}>${l.to.id}`)

  it('is left on the first day and reached again on the last', () => {
    const items = [
      testItem('a', 'winery', '2030-01-01 13:00', '2030-01-01 14:00', at('museum')),
      hotel,
      testItem('b', 'food', '2030-01-03 12:00', '2030-01-03 13:30', at('cafe')),
    ]
    expect(from(items, '2030-01-01')).toEqual(['home>museum', 'museum>hotel'])
    expect(from(items, '2030-01-02')).toEqual([])
    expect(from(items, '2030-01-03')).toEqual(['hotel>cafe', 'cafe>home'])
    const [leave] = dayLegs(items, '2030-01-01', places, home)
    expect(leave.edge).toBe('out')
    expect(homeTime(leave, 293)).toMatchObject({ date: '2030-01-01', time: '08:05' })
    const back = dayLegs(items, '2030-01-03', places, home).at(-1)!
    expect([back.edge, back.item.id]).toEqual(['back', 'b'])
    expect(homeTime(back, 293)).toMatchObject({ date: '2030-01-03', time: '18:25' })
    expect(homeTime(back, undefined)).toBeUndefined()
    // On the clock: the way back starts when the last plan is over and lasts as long as the drive.
    expect(homeDrive(back, 293, '2030-01-03')).toMatchObject({ top: 13 * 60 + 30, height: 293, leaving: false })
    expect(homeDrive(back, 293, '2030-01-02')).toBeUndefined()
    expect(homeDrive(back, undefined, '2030-01-03')).toBeUndefined()
    // The way out ends when the first plan begins: 13:00 less 293 minutes, rounded down to five.
    const out = dayLegs(items, '2030-01-01', places, home)[0]
    expect(homeDrive(out, 293, '2030-01-01')).toMatchObject({ top: 8 * 60 + 5, height: 293, leaving: true })
    // Straight to a hotel with a check-in time: the drive ends then.
    const toHotel = dayLegs([{ ...hotel, start: when('2030-01-01 15:00') }], '2030-01-01', places, home)[0]
    expect(homeDrive(toHotel, 60, '2030-01-01')).toMatchObject({ top: 14 * 60, leaving: true })
  })
  it('still has a place on the clock when the first or last stop has no time', () => {
    // The first stop has no time, the next is at 14:00: the drive ends then rather than not showing.
    const loose = [testItem('a', 'winery', '2030-01-01', undefined, at('cafe')), testItem('b', 'food', '2030-01-01 14:00', undefined, at('museum')), hotel]
    const out = dayLegs(loose, '2030-01-01', places, home)[0]
    expect(out.before).toBeUndefined()
    expect(homeDrive(out, 120, '2030-01-01')).toBeUndefined()
    expect(homeDrive(out, 120, '2030-01-01', 14 * 60)).toMatchObject({ top: 12 * 60, height: 120, leaving: true })
    // A drive that would have to start the day before has no place on this day's clock.
    expect(homeDrive(out, 120, '2030-01-01', 60)).toBeUndefined()
    // Home from a last day with nothing but checking out at 11:00, and from one whose last plan has no time.
    const [fromHotel] = dayLegs([{ ...hotel, end: when('2030-01-03 11:00') }], '2030-01-03', places, home)
    expect(homeDrive(fromHotel, 90, '2030-01-03')).toMatchObject({ top: 11 * 60, height: 90, leaving: false, time: { time: '12:30' } })
    const back = dayLegs([hotel, testItem('z', 'winery', '2030-01-03', undefined, at('cafe'))], '2030-01-03', places, home).at(-1)!
    expect(homeDrive(back, 90, '2030-01-03')).toBeUndefined()
    expect(homeDrive(back, 90, '2030-01-03', 13 * 60)).toMatchObject({ top: 13 * 60, leaving: false })
  })
  it('sets off when it was carried onto the clock by hand, whatever the plans say', () => {
    const placed = (leg: ReturnType<typeof dayLegs>[number], time: string) => ({ ...leg, item: { ...leg.item, travel: { [`${leg.from.id}_${leg.to.id}`]: { time } } } })
    const items = [{ ...hotel, start: when('2030-01-01 15:00') }, testItem('z', 'winery', '2030-01-03 10:00', '2030-01-03 12:00', at('cafe'))]
    const out = placed(dayLegs(items, '2030-01-01', places, home)[0], '09:30')
    expect(homeDrive(out, 120, '2030-01-01')).toMatchObject({ top: 9 * 60 + 30, height: 120, leaving: true, placed: true, time: { time: '09:30' } })
    expect(homeTime(out, 120)).toMatchObject({ date: '2030-01-01', time: '09:30' })
    // With no travel time yet it still has a place, an hour long.
    expect(homeDrive(out, undefined, '2030-01-01')).toMatchObject({ top: 9 * 60 + 30, height: 60 })
    const back = placed(dayLegs(items, '2030-01-03', places, home).at(-1)!, '14:00')
    expect(homeDrive(back, 90, '2030-01-03')).toMatchObject({ top: 14 * 60, height: 90, leaving: false, time: { time: '15:30' } })
    expect(homeTime(back, 90)).toMatchObject({ date: '2030-01-03', time: '15:30' })
    // The way back to the hotel has a place on the clock only when it was given one.
    const day = [hotel, testItem('a', 'food', '2030-01-02', undefined, at('museum'))]
    const toHotel = wayBack(dayLegs(day, '2030-01-02', places, home))!
    expect(homeDrive(toHotel, 20, '2030-01-02', 600)).toBeUndefined()
    expect(homeDrive(placed(toHotel, '21:00'), 20, '2030-01-02')).toMatchObject({ top: 21 * 60, height: 20, leaving: true })
  })
  it('leads to the airport a flight leaves from, and home from the one it lands at', () => {
    const items = [
      testItem('out', 'flight', '2030-01-01 09:00', '2030-01-01 11:00', at('port', 'far')),
      testItem('in', 'flight', '2030-01-03 15:00', '2030-01-03 17:00', at('far', 'port')),
    ]
    expect(from(items, '2030-01-01')).toEqual(['home>port'])
    expect(from(items, '2030-01-03')).toEqual(['port>home'])
    // Two hours at the airport before the flight.
    expect(homeTime(dayLegs(items, '2030-01-01', places, home)[0], 40)?.time).toBe('06:20')
    expect(homeTime(dayLegs(items, '2030-01-03', places, home)[0], 40)?.time).toBe('17:40')
  })
  it('goes straight home from the last hotel when the last day is empty, and nowhere without plans', () => {
    expect(from([hotel], '2030-01-03')).toEqual(['hotel>home'])
    expect(from([], '2030-01-01')).toEqual([])
    expect(dayLegs([hotel], '2030-01-03', places)).toEqual([])
  })
})
