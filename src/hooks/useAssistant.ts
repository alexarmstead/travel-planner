import { useRef, useState } from 'react'
import { askSuggestion } from '../data/worker'
import { addNotes, recentChat, type AssistantMemory } from '../lib/memory'
import { changeStart } from '../lib/items'
import { candidates, currentPicks, dayInfos, fallbackPicks, movable, readMoves, readPicks, suggestRequest, type HoursMap, type Move, type Pick } from '../lib/suggest'
import type { Place } from '../lib/types'
import { loadHours } from './useHours'
import type { Planner } from './usePlanner'

type ChatLine = AssistantMemory['chat'][number]

/**
 * The assistant for one trip: it proposes days and times for saved places, takes feedback, and remembers.
 * Its state lives beside the trip, so leaving the Assistant tab and coming back loses nothing.
 */
export function useAssistant(plan: Planner) {
  const [picks, setPicks] = useState<Pick[]>()
  /** Proposed changes to plans already on the calendar. */
  const [moves, setMoves] = useState<Move[]>([])
  const [busy, setBusy] = useState(false)
  /** Why the assistant gave no answer: 503 means it is not set up in Cloudflare. */
  const [plain, setPlain] = useState<number>()
  const [hours, setHours] = useState<HoursMap>(new Map())
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(new Set())
  /** Lines said since the trip was opened and not saved yet, after the saved ones. */
  const [said, setSaid] = useState<ChatLine[]>()
  const run = useRef(0)

  const notes = plan.memory?.notes ?? []
  const chat = said ?? plan.memory?.chat ?? []
  const scope = plan.day ? [plan.day] : plan.days
  const places = candidates(plan.places, plan.allItems)
  const movers = movable(plan.allItems, scope)
  /** There is something to arrange: a saved place with no day, or a plan that may be moved. */
  const hasWork = places.length > 0 || movers.length > 0

  /** Asks for a plan. With `feedback`, asks for the present one to be changed. */
  const ask = async (feedback?: string) => {
    if (busy || !hasWork) return
    const mine = ++run.current
    const talk: ChatLine[] = feedback ? [...chat, { role: 'user', text: feedback }] : chat
    setSaid(talk)
    setBusy(true)
    const days = dayInfos(plan.allItems, scope, plan.placeMap, plan.titleOf)
    // Without hours the proposal still comes, by the usual times for each kind of place.
    const visited = movers.flatMap((i) => plan.placeMap.get(i.placeId) ?? [])
    const all = [...new Map<string, Place>([...places, ...visited].map((p) => [p.id, p])).values()]
    const known = await loadHours(all, (id, googleId) => plan.updatePlace(id, { googleId })).catch((): HoursMap => new Map())
    const request = { ...suggestRequest(days, places, known, movers), notes }
    const finish = (found: Pick[], changed: Move[], line: string, learned?: string[]) => {
      if (mine !== run.current) return
      const next: ChatLine[] = line ? [...talk, { role: 'assistant', text: line }] : talk
      setHours(known)
      setPicks(found)
      setMoves(changed)
      setSkipped(new Set())
      setSaid(next)
      setBusy(false)
      if (feedback) void plan.saveMemory({ notes: addNotes(notes, learned), chat: recentChat(next) })
    }
    try {
      const answer = await askSuggestion(feedback ? { ...request, current: currentPicks(picks ?? [], places), chat: recentChat(talk) } : request)
      const found = readPicks(answer.picks, days, places, known)
      const changed = readMoves(answer.moves, days, movers, known)
      if (!found.length && !changed.length && !feedback && places.length) throw { status: 0 }
      const dropped = (answer.picks?.length ?? 0) + (answer.moves?.length ?? 0) - found.length - changed.length
      setPlain(undefined)
      // Every message gets an answer, even when the model sent no words of its own.
      const words = answer.note || (found.length || changed.length ? 'Here is the plan as it stands now.' : feedback ? 'I did not find anything to change.' : '')
      finish(found, changed, [words, dropped > 0 && `I left out ${dropped} that I could not check or that fell outside opening hours.`].filter(Boolean).join(' '), answer.remember)
    } catch (error) {
      setPlain((error as { status?: number }).status ?? 0)
      // Feedback needs the assistant itself; a first plan can still be worked out without it.
      if (feedback) finish(picks ?? [], moves, 'I could not answer just now. Nothing has changed; try again in a moment.')
      else finish(fallbackPicks(days, places, known), [], '')
    }
  }

  const chosen = picks?.filter((p) => !skipped.has(p.placeId) && plan.placeMap.has(p.placeId)) ?? []
  const chosenMoves = moves.filter((m) => !skipped.has(m.itemId) && plan.itemMap.has(m.itemId))
  return {
    picks, moves, busy, plain, hours, skipped, chosen, chosenMoves, chat, notes, hasWork,
    hasPlaces: places.length > 0,
    scope: plan.day,
    suggest: () => ask(),
    revise: (text: string) => ask(text),
    toggle: (id: string) => setSkipped((old) => new Set(old.has(id) ? [...old].filter((x) => x !== id) : [...old, id])),
    forget: (note: string) => plan.saveMemory({ notes: notes.filter((n) => n !== note), chat: recentChat(chat) }),
    /** Puts the ticked suggestions on the calendar, and makes the ticked moves. */
    add: () => {
      for (const pick of chosen) plan.dropPlace(plan.placeMap.get(pick.placeId)!, pick.date, pick.time)
      for (const move of chosenMoves) {
        const item = plan.itemMap.get(move.itemId)!
        void plan.updateItem(item.id, changeStart(item, { ...item.start, date: move.date, time: move.time }))
      }
      setPicks(undefined)
      setMoves([])
      plan.setTab('plan')
    },
  }
}

export type Assistant = ReturnType<typeof useAssistant>
