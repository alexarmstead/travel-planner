import { describe, expect, it } from 'vitest'
import { tripDays } from './dates'
import { readQuick, type Quick } from './quickText'

// Thursday to Sunday.
const days = tripDays('2027-04-08', '2027-04-11')
const [THU, FRI, SAT, SUN] = days
const read = (text: string, today = '2027-01-05') => readQuick(text, days, today)
const cases = (list: [string, Partial<Quick>][]) =>
  it.each(list)('%s', (text, want) => {
    const { query, date, time, endTime } = read(text)
    expect({ query, date, time, endTime }).toEqual({ date: '', time: '', endTime: '', ...want })
  })

describe('a place with a day and a time', () => cases([
  ['Barnaby fri 7:30pm', { query: 'Barnaby', date: FRI, time: '19:30' }],
  ['dinner at Long Table Friday 7', { query: 'Long Table', date: FRI, time: '19:00' }],
  ['Long Table 4/9 19:00', { query: 'Long Table', date: FRI, time: '19:00' }],
  ['Long Table April 9 at 7:30 PM', { query: 'Long Table', date: FRI, time: '19:30' }],
  ['Long Table, Fri, Apr 9, 2027 at 7:30 PM', { query: 'Long Table', date: FRI, time: '19:30' }],
  ['Friday dinner at Long Table', { query: 'Long Table', date: FRI }],
  ['Long Table dinner friday 7pm', { query: 'Long Table', date: FRI, time: '19:00' }],
  ['Mill Creek tasting sat at 2', { query: 'Mill Creek', date: SAT, time: '14:00' }],
  // A spa at seven is in the evening; a hike at seven is not.
  ['Spa Friday 7', { query: 'Spa', date: FRI, time: '19:00' }],
  ['Hot Springs Spa fri at 7', { query: 'Hot Springs Spa', date: FRI, time: '19:00' }],
  ['Ridge Trail hike friday at 7', { query: 'Ridge Trail hike', date: FRI, time: '07:00' }],
  ['City Museum sat at 10', { query: 'City Museum', date: SAT, time: '10:00' }],
  // Twelve at night is the first minute of the next day.
  ['Late Bar Saturday night 12', { query: 'Late Bar', date: SUN, time: '00:00' }],
  ['Late Bar saturday night at 12:30', { query: 'Late Bar', date: SUN, time: '00:30' }],
  ['lunch at Long Table saturday 12', { query: 'Long Table', date: SAT, time: '12:00' }],
  ['lunch at Long Table saturday 1', { query: 'Long Table', date: SAT, time: '13:00' }],
  ['breakfast at Quail Bakery sunday at 8', { query: 'Quail Bakery', date: SUN, time: '08:00' }],
  ['Long Table @ 8 fri', { query: 'Long Table', date: FRI, time: '20:00' }],
  ['Sunday morning Goat Rock Beach at 9', { query: 'Goat Rock Beach', date: SUN, time: '09:00' }],
  ['Goat Rock Beach on the 10th at 2pm', { query: 'Goat Rock Beach', date: SAT, time: '14:00' }],
  ['9 April Long Table 20:15', { query: '9 April Long Table', time: '20:15' }],
  ['Long Table 9 April 20:15', { query: 'Long Table', date: FRI, time: '20:15' }],
  ['Long Table 2027-04-10 19:00', { query: 'Long Table', date: SAT, time: '19:00' }],
  ['Long Table 7p', { query: 'Long Table', time: '19:00' }],
  ['Long Table fri at noon', { query: 'Long Table', date: FRI, time: '12:00' }],
  ['Long Table 10/4', { query: 'Long Table', date: SAT }],
  ['Fri: Long Table 6.30pm', { query: 'Long Table', date: FRI, time: '18:30' }],
  ['Breakfast 24 Diner fri', { query: 'Breakfast 24 Diner', date: FRI }],
  ['dinner fri at 7', { query: 'dinner', date: FRI, time: '19:00' }],
  ['Friday Barnaby 7pm', { query: 'Barnaby', date: FRI, time: '19:00' }],
  ['add Long Table to friday 7pm', { query: 'Long Table', date: FRI, time: '19:00' }],
  ['Long Table 7 o’clock on Friday', { query: 'Long Table', date: FRI, time: '19:00' }],
  ['Long Table - Friday, April 9 · 7:30 PM', { query: 'Long Table', date: FRI, time: '19:30' }],
  ['Garden tour sat 4pm for 90 minutes', { query: 'Garden tour', date: SAT, time: '16:00', endTime: '17:30' }],
]))

describe('ranges', () => cases([
  ['Mill Creek fri 2pm-4pm', { query: 'Mill Creek', date: FRI, time: '14:00', endTime: '16:00' }],
  ['Mill Creek fri 2-4pm', { query: 'Mill Creek', date: FRI, time: '14:00', endTime: '16:00' }],
  ['Mill Creek fri 11-2pm', { query: 'Mill Creek', date: FRI, time: '11:00', endTime: '14:00' }],
  ['Mill Creek from 10:30am to 12pm sat', { query: 'Mill Creek', date: SAT, time: '10:30', endTime: '12:00' }],
  ['2pm – 4pm', { query: '', time: '14:00', endTime: '16:00' }],
]))

describe('names are left alone', () => cases([
  ['Long Table', { query: 'Long Table' }],
  ['7 Stones Tavern', { query: '7 Stones Tavern' }],
  ['7 Stones Tavern fri 8pm', { query: '7 Stones Tavern', date: FRI, time: '20:00' }],
  ['dinner at 7 Stones Tavern friday', { query: '7 Stones Tavern', date: FRI }],
  ['Friday 7 Stones Tavern', { query: 'Friday 7 Stones Tavern' }],
  ['May Kitchen', { query: 'May Kitchen' }],
  ['May Kitchen sat 6pm', { query: 'May Kitchen', date: SAT, time: '18:00' }],
  ['Sunday in Brooklyn', { query: 'Sunday in Brooklyn' }],
  ['Sunday in Brooklyn fri 10am', { query: 'Sunday in Brooklyn', date: FRI, time: '10:00' }],
  ['“Friday Saturday Sunday” fri 6pm', { query: 'Friday Saturday Sunday', date: FRI, time: '18:00' }],
  ['Sun Cafe 9am', { query: 'Sun Cafe', time: '09:00' }],
  ['Ruby Tuesday', { query: 'Ruby Tuesday' }],
  ['Pier 39 friday', { query: 'Pier 39', date: FRI }],
  ['The Breakfast Club', { query: 'The Breakfast Club' }],
  ['Mill Creek Tasting Room', { query: 'Mill Creek Tasting Room' }],
  ['In Bloom', { query: 'In Bloom' }],
  ['On the Edge', { query: 'On the Edge' }],
  ['14 Sample Creek Rd', { query: '14 Sample Creek Rd' }],
  ['Studio 54', { query: 'Studio 54' }],
  ['Route 24/7 Diner', { query: 'Route 24/7 Diner' }],
  ['Second Friday Art Walk', { query: 'Second Friday Art Walk' }],
  ['Marlowe', { query: 'Marlowe' }],
  ['Monroe Hall', { query: 'Monroe Hall' }],
]))

describe('a kind of plan', () => {
  it('comes from the words', () => {
    const kinds = ['dinner at Long Table', 'wine tasting at Mill Creek', 'drinks at Lark Bar', 'hike at Goat Rock', 'Long Table', 'UA 123'].map((t) => [read(t).kind, read(t).query])
    expect(kinds).toEqual([['food', 'Long Table'], ['winery', 'Mill Creek'], ['cocktails', 'Lark Bar'], ['activity', 'Goat Rock'], [undefined, 'Long Table'], ['flight', '']])
  })
  it('stays as the title when nothing else is said', () =>
    expect(read('tasting fri 11am')).toMatchObject({ query: 'tasting', kind: 'winery', date: FRI, time: '11:00' }))
})

describe('days near today', () => {
  it('counts from today during the trip', () => {
    expect(read('tasting tomorrow 11am', THU)).toMatchObject({ date: FRI, time: '11:00', kind: 'winery' })
    expect(read('dinner tonight at 8', SAT)).toMatchObject({ date: SAT, time: '20:00' })
  })
  it('leaves the day open before the trip', () => expect(read('Long Table tomorrow 7pm')).toMatchObject({ query: 'Long Table', date: '', time: '19:00' }))
  it('takes the next such weekday, and the first one before the trip', () => {
    const long = tripDays('2027-04-08', '2027-04-20')
    expect(readQuick('Long Table fri', long, '2027-04-10').date).toBe('2027-04-16')
    expect(readQuick('Long Table fri', long, '2027-01-01').date).toBe(FRI)
  })
  it('never makes up a weekday the trip does not have', () => expect(read('Long Table tuesday 7pm')).toMatchObject({ query: 'Long Table tuesday', date: '' }))
  it('keeps a date outside the trip as typed', () => expect(read('Long Table May 3').date).toBe('2027-05-03'))
})

describe('flights', () => {
  it.each([
    ['UA 123 apr 9 9:15am', 'UA 123', FRI, '09:15', ''],
    ['ua123 fri 9:15am', 'UA 123', FRI, '09:15', ''],
    ['flight XX 12 SFO to JFK apr 8 9:15', 'XX 12', THU, '09:15', 'SFO to JFK'],
    ['B6 616 4/11 13:40', 'B6 616', SUN, '13:40', ''],
  ])('%s', (text, flightNumber, date, time, query) => expect(read(text)).toMatchObject({ kind: 'flight', flightNumber, date, time, query }))
  it('is not found in other words', () => {
    for (const text of ['Highway US 101', 'dinner at 7', 'as 12 friends', 'Long Table pm 7']) expect(read(text).flightNumber).toBeUndefined()
  })
})

describe('bookings', () => {
  it('reads the code and the number of people', () => {
    expect(read('Long Table fri 7pm for 2 confirmation #ABC123')).toMatchObject({ query: 'Long Table', party: 2, confirmation: 'ABC123', time: '19:00' })
    expect(read('Table for four at Long Table fri 7pm')).toMatchObject({ query: 'Long Table', party: 4, date: FRI })
    expect(read('Long Table for 7pm fri')).toMatchObject({ query: 'Long Table', time: '19:00' })
    expect(read('Long Table for 7pm fri').party).toBeUndefined()
    expect(read('booking at Long Table')).toMatchObject({ query: 'Long Table' })
  })
  it('reads a short confirmation', () => {
    const mail = 'Hi Ada,\n\nYour reservation at Long Table is confirmed.\n\nFriday, April 9, 2027 at 7:30 PM\nParty of 2\nConfirmation #ABC123\n\n21 Plaza St'
    expect(read(mail)).toEqual({ query: 'Long Table', date: FRI, time: '19:30', endTime: '', party: 2, confirmation: 'ABC123' })
  })
  it('reads one in a sentence', () => {
    const text = "You're all set! Your table for 2 at Long Table is booked for Fri, Apr 9 at 7:30 PM. Confirmation: 88213."
    expect(read(text)).toEqual({ query: 'Long Table', date: FRI, time: '19:30', endTime: '', party: 2, confirmation: '88213' })
  })
  it('reads the nights of a stay', () => expect(read('The Orchard Inn April 8-11')).toMatchObject({ query: 'The Orchard Inn', date: THU, endDate: SUN }))
  it('finds the name on a line of its own', () => {
    const mail = 'Thank you for booking!\nMill Creek Tasting Room\nDate: Saturday, April 10, 2027\nTime: 11:00 AM - 1:00 PM\nGuests: 2\nConfirmation number: MC-20391'
    expect(read(mail)).toMatchObject({ query: 'Mill Creek Tasting Room', date: SAT, time: '11:00', endTime: '13:00', confirmation: 'MC-20391' })
  })
  it('sets a link aside', () => {
    expect(read('Long Table fri 7pm https://long-table.com/book')).toMatchObject({ query: 'Long Table', link: 'https://long-table.com/book', date: FRI, time: '19:00' })
    expect(read('long-table.com')).toMatchObject({ query: '', link: 'https://long-table.com' })
  })
})
it('takes empty text', () => expect(read('  ')).toEqual({ query: '', date: '', time: '', endTime: '' }))
