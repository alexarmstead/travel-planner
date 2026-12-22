import { expect, it } from 'vitest'
import { addNotes, recentChat } from './memory'

it('keeps new preferences once, and drops the oldest past the limit', () => {
  expect(addNotes(['Dinner after 7:30 PM'], ['dinner after 7:30 pm.', ' No more than two wineries a day ', '', 5, null])).toEqual(['Dinner after 7:30 PM', 'No more than two wineries a day', '5'])
  expect(addNotes(['a'], 'nonsense')).toEqual(['a'])
  const many = addNotes(Array.from({ length: 20 }, (_, i) => `note ${i}`), ['newest'])
  expect([many.length, many[0], many.at(-1)]).toEqual([20, 'note 1', 'newest'])
  expect(recentChat(Array.from({ length: 15 }, (_, i) => ({ role: 'user' as const, text: `${i}` })))).toHaveLength(12)
})
