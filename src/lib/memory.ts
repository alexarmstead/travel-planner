export interface ChatLine {
  role: 'user' | 'assistant'
  text: string
  /** What the assistant proposed with this line, in words, so a reopened chat still makes sense. */
  plan?: string[]
  /** That proposal was put on the calendar. */
  done?: boolean
  /** Preferences it began to remember here. */
  kept?: string[]
}
/**
 * What the assistant keeps for a trip, shared by both travelers. The record `memory` holds the lasting
 * preferences; every other record is one chat, under an id that sorts by when it began.
 */
export interface AssistantMemory {
  notes?: string[]
  title?: string
  chat: ChatLine[]
}
export type Session = AssistantMemory & { id: string }

const KEPT_LINES = 60
export const newSessionId = (now = Date.now()) => `s${now.toString(36).padStart(9, '0')}`
const began = (id: string) => (id.startsWith('s') ? parseInt(id.slice(1), 36) : NaN)
const day = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' })

/** Chats with something in them, newest first. The chat kept before there were sessions comes last. */
export const listSessions = (records: Session[]) =>
  records.filter((r) => r.chat?.length).sort((a, b) => Number(b.id !== 'memory') - Number(a.id !== 'memory') || b.id.localeCompare(a.id))

/** "Dec 21 · Make dinner later" */
export function sessionLabel({ id, title, chat }: Session): string {
  const name = title || chat.find((line) => line.role === 'user')?.text || 'Chat'
  return [Number.isNaN(began(id)) ? 'Earlier' : day.format(began(id)), name.slice(0, 48)].join(' · ')
}

/** A chat as it is saved: named after the first thing asked, and not growing without end. */
export const sessionToSave = (old: Session | undefined, chat: ChatLine[]): AssistantMemory => ({
  title: old?.title || chat.find((line) => line.role === 'user')?.text.slice(0, 60) || '',
  chat: chat.slice(-KEPT_LINES),
})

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

/** The part of a chat the assistant is sent. */
export const recentChat = (chat: ChatLine[]) => chat.slice(-CHAT_LIMIT)

const LINE_LIMIT = 500
/** Only words go to the assistant. Its last proposal goes along in words when it is not sent any other way. */
export function chatToSend(chat: ChatLine[], tellPlan: boolean): Pick<ChatLine, 'role' | 'text'>[] {
  const last = tellPlan ? chat.findLast((line) => line.plan?.length) : undefined
  return recentChat(chat).map((line) => ({
    role: line.role,
    text: (line === last && !line.done ? `${line.text} (Proposed: ${line.plan!.join('; ')})` : line.text).slice(0, LINE_LIMIT),
  }))
}
