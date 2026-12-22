import { describe, expect, it } from 'vitest'
import { when } from './testItems'
import { formatLength, lengthMinutes, zoneAt } from './zones'

const [LA, NY, PARIS] = ['America/Los_Angeles', 'America/New_York', 'Europe/Paris']

describe('flight length', () => {
  it.each([
    ['eastward', when('2030-06-01 09:00', LA), when('2030-06-01 17:15', NY), '5h 15m'],
    ['eastward overnight', when('2030-06-01 19:00', NY), when('2030-06-02 08:20', PARIS), '7h 20m'],
    ['westward', when('2030-06-08 13:30', PARIS), when('2030-06-08 15:45', NY), '8h 15m'],
    ['westward overnight', when('2030-06-08 22:00', PARIS), when('2030-06-09 00:31', LA), '11h 31m'],
  ])('%s', (_, start, end, expected) => expect(formatLength(lengthMinutes(start, end)!)).toBe(expected))

  it('counts real time across a clock change', () => {
    expect(lengthMinutes(when('2027-03-14 00:30', LA), when('2027-03-14 04:30', LA))).toBe(180)
    expect(lengthMinutes(when('2027-11-07 00:30', LA), when('2027-11-07 04:30', LA))).toBe(300)
  })
  it('crosses the date line backwards', () =>
    expect(lengthMinutes(when('2027-05-02 00:30', 'Asia/Tokyo'), when('2027-05-01 13:00', 'Pacific/Honolulu'))).toBe(450))
  it('needs both times', () => expect(lengthMinutes(when('2027-05-02'), when('2027-05-02 10:00'))).toBeNull())
})

it('writes lengths', () => {
  expect(formatLength(45)).toBe('45m')
  expect(formatLength(120)).toBe('2h')
})

it('finds the zone of a place', () => {
  expect(zoneAt({ lat: 48.86, lng: 2.35 })).toBe('Europe/Paris')
  expect(zoneAt({ lat: 37.62, lng: -122.38 })).toBe('America/Los_Angeles')
  expect(zoneAt({ lat: -36.85, lng: 174.76 })).toBe('Pacific/Auckland')
})
