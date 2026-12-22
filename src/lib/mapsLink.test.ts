import { describe, expect, it } from 'vitest'
import { findMapsLink, isShortLink, readMapsLink, splitLinkText } from './mapsLink'

describe('finding a link', () => {
  it('works inside shared text', () =>
    expect(findMapsLink('Eiffel Tower\nhttps://maps.app.goo.gl/AbC123?g_st=ic')).toBe('https://maps.app.goo.gl/AbC123?g_st=ic'))
  it.each(['https://www.google.com/maps/place/X', 'https://maps.google.com/?q=X', 'https://www.google.co.uk/maps/@1,2,3z'])(
    'accepts %s', (link) => expect(findMapsLink(link)).toBe(link))
  it.each(['Paris', 'https://example.com/maps', 'https://google.com.evil.com/maps', 'https://www.google.com/search?q=x'])(
    'ignores %s', (text) => expect(findMapsLink(text)).toBeNull())
  it('knows which links need expanding', () => {
    expect(isShortLink('https://maps.app.goo.gl/x')).toBe(true)
    expect(isShortLink('https://www.google.com/maps')).toBe(false)
  })
})

describe('reading a link', () => {
  it('prefers the pin to the map center', () =>
    expect(readMapsLink('https://www.google.com/maps/place/Eiffel+Tower/@48.80,2.20,13z/data=!3m1!4b1!4m6!3m5!1s0x1:0x2!8m2!3d48.8584!4d2.2945!16s')).toEqual({
      name: 'Eiffel Tower', at: { lat: 48.8584, lng: 2.2945 },
    }))
  it('falls back to the map center', () =>
    expect(readMapsLink('https://www.google.com/maps/place/Caf%C3%A9/@48.8,2.3,13z')).toEqual({ name: 'Café', at: { lat: 48.8, lng: 2.3 } }))
  it('reads coordinates given as a query, without using them as a name', () => {
    expect(readMapsLink('https://maps.google.com/?q=48.8,2.4')).toEqual({ name: '', at: { lat: 48.8, lng: 2.4 } })
    expect(readMapsLink('https://www.google.com/maps/search/48.8,+2.4')).toEqual({ name: '', at: { lat: 48.8, lng: 2.4 } })
  })
  it('gives just the name when there are no coordinates', () =>
    expect(readMapsLink('https://maps.google.com?q=Some+Hotel,+5+Rue+Test,+Paris&ftid=0x1:0x2')).toEqual({
      name: 'Some Hotel, 5 Rue Test, Paris', at: null,
    }))
  it('rejects impossible coordinates and survives bad encoding', () => {
    expect(readMapsLink('https://www.google.com/maps/@133.9,18.3,13z').at).toBeNull()
    expect(readMapsLink('https://www.google.com/maps/place/100%/@1,2,3z').at).toEqual({ lat: 1, lng: 2 })
  })
})

describe('splitting the text of a business link', () => {
  it('separates the name from the street address', () =>
    expect(splitLinkText('Some Cafe, 5 Test St, Springfield, IL 62701')).toEqual({
      name: 'Some Cafe',
      address: '5 Test St, Springfield, IL 62701',
      addressSearches: ['5 Test St, Springfield, IL 62701', '5 Test St, Springfield'],
      nameSearches: ['Some Cafe, 5 Test St, Springfield, IL 62701', 'Some Cafe, Springfield', 'Some Cafe'],
    }))
  it.each(['5 Test St Ste 10, Springfield', '5 Test St # 10, Springfield', '5 Test St, Unit B, Springfield'])('looks past the suite in %s', (address) =>
    expect(splitLinkText(`Some Cafe, ${address}, IL 62701`)).toMatchObject({
      address: `${address}, IL 62701`,
      addressSearches: ['5 Test St, Springfield, IL 62701', '5 Test St, Springfield'],
    }))
  it('leaves street names that only look like a suite alone', () =>
    expect(splitLinkText('Some Cafe, 12 Flower Rd, Unity, OR 97884').addressSearches[0]).toBe('12 Flower Rd, Unity, OR 97884'))
  it('copes with a name alone, or a name and a city', () => {
    expect(splitLinkText('Some Cafe')).toMatchObject({ addressSearches: [], nameSearches: ['Some Cafe'] })
    expect(splitLinkText('Some Park, Paris, France')).toMatchObject({ address: '', nameSearches: ['Some Park, Paris, France', 'Some Park, Paris', 'Some Park'] })
  })
})
