import { expect, it } from 'vitest'
import { findWebLink, nameFromUrl, pageTitle } from './pageName'

it.each([
  ['https://www.longtable.example', 'longtable'],
  ['https://barnaby.com', 'barnaby'],
  ['https://long-table.com/menus/dinner?x=1', 'long table'],
  ['https://www.long-table.co.uk/', 'long table'],
  ['https://visit.millcreek.com/tastings', 'millcreek'],
  ['https://www.opentable.com/r/long-table-healdsburg?ref=1', 'long table healdsburg'],
  ['https://www.opentable.com/long-table', 'long table'],
  ['https://resy.com/cities/healdsburg-ca/venues/long-table?date=2027-04-09', 'long table'],
  ['https://www.exploretock.com/mill-creek/event/123/tasting', 'mill creek'],
  ['https://www.yelp.com/biz/lark-bar-healdsburg-2', 'lark bar healdsburg'],
  ['https://www.booking.com/hotel/us/orchard-inn.en-gb.html', 'orchard inn'],
  ['https://www.tripadvisor.com/Restaurant_Review-g32-d12-Reviews-Long_Table-Healdsburg_California.html', 'Long Table'],
  ['https://www.alltrails.com/trail/us/california/goat-rock-trail', 'goat rock trail'],
  ['https://www.eventbrite.com/e/spring-tasting-tickets-12345', 'spring tasting'],
  ['not a link', ''],
])('%s names %s', (link, name) => expect(nameFromUrl(link)).toBe(name))

it('finds the name in a page title', () => {
  const title = (text: string, site = '') => pageTitle({ title: text, site })
  expect(title('Long Table | Healdsburg, CA')).toBe('Long Table')
  expect(title('Home - Long Table')).toBe('Long Table')
  expect(title('Reservations | Long Table')).toBe('Long Table')
  expect(title('Welcome to Long Table')).toBe('Long Table')
  expect(title('Mill-Creek Winery')).toBe('Mill-Creek Winery')
  expect(title('Home', 'Long Table')).toBe('Long Table')
  expect(title('', 'OpenTable')).toBe('')
})

it('finds a link in text, or an address typed alone', () => {
  expect(findWebLink('Try this (https://long-table.com/a).')).toBe('https://long-table.com/a')
  expect(findWebLink('long-table.com')).toBe('https://long-table.com')
  expect(findWebLink('dinner at Long Table')).toBeUndefined()
  expect(findWebLink('St. Test')).toBeUndefined()
  expect(findWebLink('7.30pm')).toBeUndefined()
})
