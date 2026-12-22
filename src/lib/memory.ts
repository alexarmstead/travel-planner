/** What the assistant keeps for a trip: lasting preferences, and the latest of the talk. Both travelers share it. */
export interface AssistantMemory {
  notes: string[]
  chat: { role: 'user' | 'assistant'; text: string }[]
}

export const NOTE_LIMIT = 20
const CHAT_LIMIT = 12
const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

/** Adds what was just learned, without repeating a note already kept. The oldest go when there are too many. */
export function addNotes(notes: string[], learned: unknown): string[] {
  const next = [...notes]
  for (const note of Array.isArray(learned) ? learned : []) {
    const text = String(note ?? '').trim().slice(0, 160)
    if (text && !next.some((n) => plain(n) === plain(text))) next.push(text)
  }
  return next.slice(-NOTE_LIMIT)
}

export const recentChat = (chat: AssistantMemory['chat']) => chat.slice(-CHAT_LIMIT)
