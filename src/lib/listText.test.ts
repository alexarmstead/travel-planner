import { expect, it } from 'vitest'
import { listLines } from './listText'

it('reads a list of places, with or without bullets and numbers', () => {
  expect(listLines('Long Table\nMill Creek Winery\nGoat Rock Beach')).toEqual(['Long Table', 'Mill Creek Winery', 'Goat Rock Beach'])
  expect(listLines('- Long Table\n• Mill Creek Winery,\n3. Goat Rock Beach\n\n4) The Lantern')).toEqual(['Long Table', 'Mill Creek Winery', 'Goat Rock Beach', 'The Lantern'])
  expect(listLines('Long Table\nlong table\nMill Creek')).toEqual(['long table', 'Mill Creek'])
  expect(listLines('Hotel Calder, Testville\n7 Stones Tavern')).toEqual(['Hotel Calder, Testville', '7 Stones Tavern'])
})

it('leaves a message, a booking or a single name to be read another way', () => {
  expect(listLines('Long Table')).toBeUndefined()
  expect(listLines('Hello Ada,\nyour table is booked.\nCopper Kettle\nWe look forward to seeing you.')).toBeUndefined()
  expect(listLines('Long Table\nFriday 7:30 PM\nParty of 2')).toBeUndefined()
  expect(listLines('Long Table\nhttps://example.com/long-table')).toBeUndefined()
  expect(listLines('Confirmation: ABC123\nLong Table')).toBeUndefined()
  expect(listLines('Dinner at Long Table Friday 7pm\nLunch Saturday')).toBeUndefined()
})
