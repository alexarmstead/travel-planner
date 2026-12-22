import { describe, expect, it } from 'vitest'
import { addDays, daysBetween, formatRange, isTripDate, moveStart, todayIso, tripDays } from './dates'

describe('trip dates', () => {
  it('lists every day, across a month end', () => {
    const days = tripDays('2027-03-29', '2027-04-15')
    expect(days).toHaveLength(18)
    expect(days[0]).toBe('2027-03-29')
    expect(days[3]).toBe('2027-04-01')
    expect(days.at(-1)).toBe('2027-04-15')
  })

  it('handles one-day trips and reversed dates', () => {
    expect(tripDays('2027-04-01', '2027-04-01')).toEqual(['2027-04-01'])
    expect(tripDays('2027-04-02', '2027-04-01')).toEqual([])
  })

  it('does not lose or repeat a day at daylight saving changes', () => {
    expect(tripDays('2027-03-13', '2027-03-15')).toEqual(['2027-03-13', '2027-03-14', '2027-03-15'])
    expect(daysBetween('2027-11-06', '2027-11-08')).toBe(2)
  })

  it('handles leap days', () => {
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
    expect(isTripDate('2027-02-29')).toBe(false)
  })

  it('rejects half-typed and empty dates', () => {
    expect(isTripDate('')).toBe(false)
    expect(isTripDate('0002-03-29')).toBe(false)
    expect(isTripDate('2027-03-29')).toBe(true)
  })

  it('keeps the length when the start moves', () => {
    expect(moveStart('2027-03-29', '2027-04-15', '2027-04-01')).toEqual({
      startDate: '2027-04-01',
      endDate: '2027-04-18',
    })
  })

  it('uses the local calendar day for today', () => {
    expect(todayIso(new Date(2027, 2, 9, 23, 30))).toBe('2027-03-09')
  })

  it('formats a range', () => {
    expect(formatRange('2027-03-29', '2027-04-15')).toBe('Mar 29 – Apr 15, 2027')
  })
})
