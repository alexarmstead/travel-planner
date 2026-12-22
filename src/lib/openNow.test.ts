import { describe, expect, it } from 'vitest'
import type { Hours } from './hours'
import { openForPlan, openNow } from './openNow'
import { testItem } from './testItems'

// 2030-01-04 is a Friday.
const point = (day: number, hour: number, minute = 0) => ({ day, hour, minute })
const hours: Hours = {
  periods: [
    { open: point(5, 11), close: point(5, 14, 30) },
    { open: point(5, 17), close: point(6, 1) },
    { open: point(0, 12), close: point(0, 20) },
  ],
  text: ['Thursday: Closed', 'Friday: 11:00 AM – 2:30 PM, 5:00 PM – 1:00 AM', 'Sunday: 12:00 – 8:00 PM'],
}
const now = (date: string, time: string) => openNow(hours, { date, time })

describe('openNow', () => {
  it('says until when a place is open, past midnight too', () => {
    expect(now('2030-01-04', '12:00')).toEqual({ text: 'Open until 2:30 PM', open: true })
    expect(now('2030-01-04', '23:00')?.text).toBe('Open until 1:00 AM')
    expect(now('2030-01-05', '00:30')?.text).toBe('Open until 1:00 AM')
  })
  it('says when a closed place opens next', () => {
    expect(now('2030-01-04', '15:00')).toEqual({ text: 'Closed now, opens 5:00 PM', open: false })
    expect(now('2030-01-05', '10:00')?.text).toBe('Closed now, opens tomorrow 12:00 PM')
    expect(now('2030-01-07', '10:00')?.text).toBe('Closed now, opens Friday 11:00 AM')
  })
  it('keeps quiet about unknown hours', () => {
    expect(openNow({ periods: [], text: [] }, { date: '2030-01-04', time: '10:00' })).toBeUndefined()
    expect(openNow({ periods: [], text: [], closedForGood: true }, { date: '2030-01-04', time: '10:00' })?.text).toBe('Permanently closed')
    expect(openNow({ periods: [{ open: point(0, 0) }], text: [] }, { date: '2030-01-04', time: '10:00' })?.text).toBe('Always open')
  })
})

describe('openForPlan', () => {
  const plan = (start: string, end?: string) => openForPlan(hours, testItem('x', 'food', start, end))
  it('gives the hours of the planned day', () => {
    expect(plan('2030-01-04 18:00', '2030-01-04 19:30')).toEqual({ text: 'Open 11:00 AM – 2:30 PM, 5:00 PM – 1:00 AM on Friday', open: true })
    expect(plan('2030-01-04')?.open).toBe(true)
  })
  it('warns of a plan while the place is shut', () => {
    expect(plan('2030-01-03 18:00')).toEqual({ text: 'Closed on Thursdays', open: false })
    expect(plan('2030-01-03')?.text).toBe('Closed on Thursdays')
    expect(plan('2030-01-06 09:00')?.text).toBe('Closed at 9:00 AM, open 12:00 – 8:00 PM')
    expect(plan('2030-01-06 19:00', '2030-01-06 21:00')?.text).toBe('Closes before this ends, open 12:00 – 8:00 PM')
  })
  it('never warns about a hotel', () => {
    expect(openForPlan(hours, testItem('x', 'stay', '2030-01-03 15:00', '2030-01-04'))).toBeUndefined()
  })
})
