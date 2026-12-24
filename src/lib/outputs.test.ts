import { expect, it } from 'vitest'
import { buildBackup, readBackup } from './backup'
import { blankCost } from './costs'
import { busyOnDay, toEvents, withoutPlanned } from './gcal'
import { buildIcs } from './ics'
import { costsTable, flightsTable, hotelsTable, toTsv } from './tables'
import { testItem, testPlace, when } from './testItems'

const places = new Map([testPlace('Here'), testPlace('There'), { ...testPlace('Inn'), address: '1 Test St' }].map((p) => [p.id, p]))
const flight = testItem('f', 'flight', '2030-01-01 22:00', '2030-01-02 06:30', { placeId: 'Here', toPlaceId: 'There', flightNumber: 'XX 1', confirmation: 'ABC', status: 'locked' })
const stay = testItem('s', 'stay', '2030-01-02', '2030-01-05', { placeId: 'Inn', roomType: 'Suite' })
const dinner = testItem('d', 'food', '2030-01-03 19:00', undefined, { title: 'Dinner; late', end: when('2030-01-03 21:00'), notes: 'Line one\nLine two' })
const items = [stay, dinner, flight]

it('lists flights and hotels in date order', () => {
  expect(flightsTable(items, places).rows).toEqual([['Tue, Jan 1', '10:00 PM', '6:30 AM (+1 day)', 'Here', 'There', 'XX 1', '', 'ABC', 'Locked in']])
  expect(hotelsTable(items, places).rows).toEqual([['Wed, Jan 2', 'Sat, Jan 5', '3', 's', '1 Test St', 'Suite', '', '', 'Tentative']])
})

it('lists priced costs with a total, ready to paste', () => {
  const costs = [
    { ...blankCost(2, { amount: 10000, basis: 'perPerson', itemId: 'd', payments: { a: { label: '', amount: 5000, dueDate: '', paidDate: '2030-01-01' } } }), id: 'd' },
    { ...blankCost(2, { amount: 9000, label: 'Tabs\tand\nlines', status: 'locked' }), id: 'x' },
    { ...blankCost(2), id: 'none' },
  ]
  const table = costsTable(costs, new Map(items.map((i) => [i.id, i])), (c) => c.label || 'Dinner')
  expect(table.rows).toEqual([
    ['Dinner', 'Tentative', '$100', '$200', '$50', '$150'],
    ['Tabs\tand\nlines', 'Locked in', '$45', '$90', '$0', '$90'],
    ['Total', '', '$145', '$290', '$50', '$240'],
  ])
  expect(toTsv(table).split('\n')).toHaveLength(4)
})

it('writes a calendar file with exact times, whole-day stays, and no prices', () => {
  const ics = buildIcs('Test, trip', items, places, (i) => i.title, Date.UTC(2030, 0, 1))
  expect(ics).toContain('X-WR-CALNAME:Test\\, trip')
  expect(ics).toContain('UID:f@trips\r\nDTSTAMP:20300101T000000Z\r\nDTSTART:20300101T220000Z\r\nDTEND:20300102T063000Z\r\nSUMMARY:f\r\nSTATUS:CONFIRMED\r\nLOCATION:Here')
  expect(ics).toContain('DTSTART;VALUE=DATE:20300102\r\nDTEND;VALUE=DATE:20300105\r\nSUMMARY:s (tentative)\r\nSTATUS:TENTATIVE\r\nLOCATION:Inn\\, 1 Test St')
  expect(ics).toContain('SUMMARY:Dinner\\; late (tentative)')
  expect(ics).toContain('DESCRIPTION:Line one\\nLine two')
  expect(ics.split('\r\n').every((line) => line.length <= 75)).toBe(true)
  expect(ics).not.toMatch(/\$|amount/i)
})

it('round-trips a backup and refuses anything else', () => {
  const trip = { name: 'Test', startDate: '2030-01-01', endDate: '2030-01-05', travelerNames: ['Ada'], notes: '', memberEmails: ['a@example.com'] }
  const text = JSON.stringify(buildBackup(trip, [...places.values()], items.map((i) => ({ ...i, updatedBy: 'a@example.com', updatedAt: 1 })), []))
  expect(text).not.toContain('example.com')
  expect(readBackup(text)).toMatchObject({ trip: { name: 'Test' }, items: [{ id: 's' }, { id: 'd' }, { id: 'f' }] })
  for (const bad of ['', '{}', '[1]', JSON.stringify({ format: 'trips-backup', version: 1, trip: { name: 'x', startDate: '2030-01-05', endDate: '2030-01-01' } }), text.replace('"id":"s"', '"id":"a/b"')]) {
    expect(() => readBackup(bad)).toThrow()
  }
})

it('turns plans into calendar events without prices', () => {
  expect(toEvents(items, places, (i) => i.title)).toEqual([
    { id: 's', title: 's (tentative)', allDay: true, start: '2030-01-02', end: '2030-01-05', tentative: true, location: 'Inn, 1 Test St', notes: 'Suite' },
    { id: 'd', title: 'Dinner; late (tentative)', allDay: false, start: '2030-01-03T19:00:00Z', end: '2030-01-03T21:00:00Z', tentative: true, location: '', notes: 'Line one\nLine two' },
    { id: 'f', title: 'f', allDay: false, start: '2030-01-01T22:00:00Z', end: '2030-01-02T06:30:00Z', tentative: false, location: 'Here', notes: 'XX 1\nConfirmation: ABC' },
  ])
  const day = testItem('walk', 'activity', '2030-01-03')
  expect(toEvents([day], places, (i) => i.title)[0]).toMatchObject({ allDay: true, start: '2030-01-03', end: '2030-01-04' })
})

it('shows a person’s own events on the right day in the trip’s zone', () => {
  const people = [{ id: 'u1', name: 'Ada', events: [
    { title: 'Call', allDay: false, start: '2030-01-03T02:00:00Z', end: '2030-01-03T03:00:00Z' },
    { title: 'Leave', allDay: true, start: '2030-01-02', end: '2030-01-04' },
  ] }]
  expect(busyOnDay(people, '2030-01-02', 'America/Los_Angeles').map((r) => [r.title, r.time, r.endTime])).toEqual([['Leave', '', ''], ['Call', '18:00', '19:00']])
  expect(busyOnDay(people, '2030-01-03', 'America/Los_Angeles').map((r) => r.title)).toEqual(['Leave'])
  expect(busyOnDay(people, '2030-01-03', 'UTC').map((r) => r.time)).toEqual(['', '02:00'])
})

it('a calendar event that repeats a plan of the day is left out', () => {
  const rows = [{ title: 'Stay at Hill Hotel' }, { title: 'Dentist' }, { title: 'Spare day' }]
  expect(withoutPlanned(rows, ['Hill Hotel', '', 'Spa']).map((r) => r.title)).toEqual(['Dentist', 'Spare day'])
  // The saved place may carry the longer name.
  expect(withoutPlanned([{ title: 'Stay at Hill Hotel' }, { title: 'Busy' }, { title: 'Sea' }], ['Hill Hotel, by the Sea']).map((r) => r.title)).toEqual(['Busy', 'Sea'])
})
