import { changeStart } from './items'
import { describe, expect, it } from 'vitest'
import { blankItem, changePlace, changeType } from './draft'
import { testItem, testPlace, when } from './testItems'

const paris = { ...testPlace('paris', 48.86, 2.35), category: 'stay' as const }
const zone = 'Europe/Paris'

it('starts tentative, with only a day', () => {
  const item = blankItem({ date: '2030-01-01' }, [testItem('a', 'note', '2030-01-01')])
  expect(item).toMatchObject({ status: 'tentative', start: when('2030-01-01'), end: when('2030-01-01') })
})

it('takes type, zone and one night from a hotel', () =>
  expect(blankItem({ date: '2030-01-01', place: paris }, [])).toMatchObject({
    type: 'stay', placeId: 'paris', start: when('2030-01-01', zone), end: when('2030-01-02', zone),
  }))

it('gives a tapped slot one hour', () =>
  expect(blankItem({ date: '2030-01-01', time: '23:30' }, [testItem('a', 'note', '2030-01-01')]).end).toEqual(when('2030-01-02 00:30')))

it('resets the end only when a stay is involved', () => {
  const plan = testItem('a', 'activity', '2030-01-01 09:00', '2030-01-01 11:00')
  expect(changeType(plan, 'food')).toEqual({ type: 'food' })
  expect(changeType(plan, 'stay').end).toEqual(when('2030-01-02'))
  expect(changeType({ ...plan, type: 'stay', end: when('2030-01-05') }, 'food').end).toEqual(when('2030-01-01 10:30'))
})

it('sets the zone of each end from its own place', () => {
  const flight = testItem('f', 'flight', '2030-01-01')
  expect(changePlace(flight, 'toPlaceId', paris)).toEqual({ toPlaceId: 'paris', end: when('2030-01-01', zone) })
  expect(changePlace({ ...flight, toPlaceId: 'x' }, 'placeId', paris)).toEqual({ placeId: 'paris', start: when('2030-01-01', zone) })
  expect(changePlace(testItem('m', 'food', '2030-01-01'), 'placeId', paris).end).toEqual(when('2030-01-01', zone))
})

describe('the usual length', () => {
  const at = (category: 'food' | 'winery' | 'cocktails') => blankItem({ date: '2030-01-02', time: '19:00', place: { ...testPlace('x'), category } }, [])
  it('is 90 minutes for a restaurant, 2 hours for a winery and an hour otherwise', () => {
    expect([at('food').end.time, at('winery').end.time, at('cocktails').end.time]).toEqual(['20:30', '21:00', '20:00'])
  })
  it('arrives with the first start time, and then stays as edited', () => {
    const untimed = blankItem({ date: '2030-01-02', place: { ...testPlace('x'), category: 'winery' } }, [])
    expect(untimed.end.time).toBe('')
    const timed = { ...untimed, ...changeStart(untimed, { ...untimed.start, time: '13:00' }) }
    expect(timed.end.time).toBe('15:00')
    const shorter = { ...timed, end: { ...timed.end, time: '14:00' } }
    expect(changeStart(shorter, { ...shorter.start, time: '14:00' }).end.time).toBe('15:00')
  })
  it('follows a change of kind unless the length was edited', () => {
    expect(changeType(at('food'), 'winery').end?.time).toBe('21:00')
    expect(changeType({ ...at('food'), end: { ...at('food').end, time: '22:00' } }, 'winery').end).toBeUndefined()
  })
})
