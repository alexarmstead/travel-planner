import { expect, it } from 'vitest'
import { addNotes, chatToSend, listSessions, newSessionId, recentChat, sessionLabel, sessionToSave } from './memory'

it('keeps new preferences once, and drops the oldest past the limit', () => {
  expect(addNotes(['Dinner after 7:30 PM'], ['dinner after 7:30 pm.', ' No more than two wineries a day ', '', 5, null])).toEqual(['Dinner after 7:30 PM', 'No more than two wineries a day', '5'])
  expect(addNotes(['a'], 'nonsense')).toEqual(['a'])
  const many = addNotes(Array.from({ length: 20 }, (_, i) => `note ${i}`), ['newest'])
  expect([many.length, many[0], many.at(-1)]).toEqual([20, 'note 1', 'newest'])
  expect(recentChat(Array.from({ length: 15 }, (_, i) => ({ role: 'user' as const, text: `${i}` })))).toHaveLength(12)
})

it('lists chats newest first, names them after the first request, and keeps the oldest kind last', () => {
  const line = (text: string) => ({ role: 'user' as const, text })
  const [first, second] = [newSessionId(Date.UTC(2030, 0, 2, 20)), newSessionId(Date.UTC(2030, 0, 5, 20))]
  expect(first < second).toBe(true)
  const records = [
    { id: 'memory', notes: ['x'], chat: [line('old talk')] },
    { id: first, title: 'Dinner later', chat: [line('Dinner later please')] },
    { id: second, chat: [{ role: 'assistant' as const, text: 'Hello' }, line('Two wineries on Monday')] },
    { id: newSessionId(1), chat: [] },
  ]
  expect(listSessions(records).map(sessionLabel)).toEqual(['Jan 5 · Two wineries on Monday', 'Jan 2 · Dinner later', 'Earlier · old talk'])
  expect(sessionToSave(undefined, [line('a'.repeat(100))]).title).toHaveLength(60)
  expect(sessionToSave(records[1], [line('other')]).title).toBe('Dinner later')
  expect(sessionToSave(undefined, Array.from({ length: 70 }, () => line('x'))).chat).toHaveLength(60)
})

it('sends only words, with the last proposal in words when it is not sent another way', () => {
  const chat = [
    { role: 'user' as const, text: 'Plan it' },
    { role: 'assistant' as const, text: 'Here.', plan: ['Mon · Bistro'], kept: ['x'] },
    { role: 'user' as const, text: 'Later' },
  ]
  expect(chatToSend(chat, true)[1]).toEqual({ role: 'assistant', text: 'Here. (Proposed: Mon · Bistro)' })
  expect(chatToSend(chat, false)[1]).toEqual({ role: 'assistant', text: 'Here.' })
  expect(chatToSend([{ ...chat[1], done: true }], true)[0].text).toBe('Here.')
})
