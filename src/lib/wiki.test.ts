import { describe, expect, it } from 'vitest'
import { pickWiki, sameName, wikiSearchUrl } from './wiki'

describe('sameName', () => {
  it('sees past accents, "the", brackets and a park’s full title', () => {
    expect(sameName('Cafe Example', 'Café Example', 'food')).toBe(true)
    expect(sameName('Old Mill', 'The Old Mill (Testville)', 'activity')).toBe(true)
    expect(sameName('Armstrong Redwoods', 'Armstrong Redwoods State Natural Reserve', 'activity')).toBe(true)
    expect(sameName('San Francisco Airport', 'San Francisco International Airport', 'transport')).toBe(true)
    expect(sameName('Grand Example Hotel', 'Grand Example', 'stay')).toBe(true)
  })
  it('never takes a neighbor', () => {
    expect(sameName('Long Table', 'Long River', 'food')).toBe(false)
    expect(sameName('Long Table', 'Long Table Park', 'food')).toBe(false)
    expect(sameName('Golden Gate Park', 'Golden Gate Bridge', 'activity')).toBe(false)
    expect(sameName('Goat Rock Beach', 'Goat Rock Park', 'activity')).toBe(false)
    expect(sameName('Mission Park', 'Mission', 'activity')).toBe(false)
    expect(sameName('River Inn', 'River', 'stay')).toBe(false)
    expect(sameName('', 'Anything', 'activity')).toBe(false)
  })
})

describe('pickWiki', () => {
  const page = (title: string, more = {}) => ({ title, extract: `${title} is a place.`, fullurl: `https://en.wikipedia.org/wiki/${title}`, ...more })
  it('prefers the exact name, and credits the image', () => {
    const image = { pageimage: 'Rock_1.jpg', thumbnail: { source: 'https://upload.wikimedia.org/r.jpg', width: 800, height: 500 } }
    const found = pickWiki({ name: 'Goat Rock', category: 'activity' }, [page('Goat Rock State Park', { index: 1 }), page('Goat Rock', { index: 2, ...image })])
    expect(found?.title).toBe('Goat Rock')
    expect(found?.image?.page).toBe('https://en.wikipedia.org/wiki/File:Rock_1.jpg')
  })
  it('gives nothing without a match or a text', () => {
    expect(pickWiki({ name: 'Long Table', category: 'food' }, [page('Long River')])).toBeUndefined()
    expect(pickWiki({ name: 'Goat Rock', category: 'activity' }, [page('Goat Rock', { extract: '' })])).toBeUndefined()
  })
  it('asks around the point', () => {
    expect(new URL(wikiSearchUrl({ lat: 1.5, lng: -2 })).searchParams.get('ggscoord')).toBe('1.5|-2')
  })
})
