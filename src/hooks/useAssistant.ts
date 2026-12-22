import { useRef, useState } from 'react'
import { items as itemStore } from '../data/records'
import { searchPlaces } from '../data/search'
import { askSuggestion, type RawIdea } from '../data/worker'
import { checkLines, tripChecks, type TightWay } from '../lib/checks'
import { formatDay } from '../lib/dates'
import { blankItem } from '../lib/draft'
import { freeStretches, takenOn } from '../lib/gaps'
import { kindFrom, pickIdea } from '../lib/ideas'
import { changeStart } from '../lib/items'
import { addNotes, chatToSend, listSessions, newSessionId, sessionToSave, type ChatLine } from '../lib/memory'
import { findSaved } from '../lib/photon'
import { localReply, toRemember, wantsIdeas } from '../lib/reply'
import {
  candidates, clean, currentPicks, dayInfos, fallbackPicks, movable, readMoves, readPicks, suggestRequest, withoutClashes, type HoursMap, type Move, type Pick,
} from '../lib/suggest'
import { formatTime } from '../lib/times'
import type { Place, PlaceFields } from '../lib/types'
import { knownHours, loadHours } from './useHours'
import type { Planner } from './usePlanner'

/** What the assistant proposes, shown in the chat under the line that brought it. */
export interface Proposal {
  /** The line it belongs to. */
  line: number
  picks: Pick[]
  moves: Move[]
  /** Suggested places that are not saved yet, by the id their picks use. */
  ideas: Map<string, Place>
  hours: HoursMap
  skipped: ReadonlySet<string>
  /** Set once it is on the calendar: takes it off again. */
  undo?: () => void
}
export type Phase = 'hours' | 'arranging' | 'thinking' | 'map'

/** The first thing to ask for. On its own it goes to the assistant without any talk. */
const FIRST = 'Suggest a plan'
const IDEAS = 5
const SEARCH_MS = 8000
const NOT_SET_UP = 503
const NOTHING_TO_ARRANGE = 400

/** Free time and things worth a look, worked out here and now. */
export function lookAt(plan: Planner) {
  const { trip, allItems: items, days, placeMap, costs, today } = plan
  const tight = days.flatMap((date) =>
    plan.travel.legsOn(date).flatMap((leg): TightWay[] => {
      const { tight, minutes } = plan.travel.timeOf(leg)
      return tight ? [{ itemId: leg.item.id, date, from: leg.from.name, to: leg.to.name, minutes: minutes!, gap: leg.gap! }] : []
    }),
  )
  const all = tripChecks({ trip, items, days, placeMap, costs, tight, today, hours: knownHours(plan.places) })
  const ahead = days.filter((d) => d >= today)
  const scope = plan.day ? [plan.day] : ahead.length ? ahead : days
  const taken = takenOn(items, scope, placeMap, trip)
  return { checks: plan.day ? all.filter((c) => c.date === plan.day) : all, taken, gaps: freeStretches(taken), scope }
}

/**
 * The assistant for one trip: it answers, proposes days and times, takes feedback, and remembers.
 * Its state lives beside the trip, so leaving the Assistant tab and coming back loses nothing.
 */
export function useAssistant(plan: Planner) {
  const [proposal, setProposal] = useState<Proposal>()
  const [phase, setPhase] = useState<Phase>()
  /** The message that got no answer, for trying again. */
  const [failed, setFailed] = useState<{ text: string; status: number }>()
  /** The open chat as it stands on this device, once something is said in it. */
  const [said, setSaid] = useState<ChatLine[]>()
  const run = useRef(0)
  /** The chat that is open: a past one that was picked, or one begun since. Otherwise the latest. */
  const [picked, setPicked] = useState<string>()

  const notes = plan.memory?.notes ?? []
  const sessions = listSessions(plan.sessions)
  const sessionId = picked ?? sessions[0]?.id
  const session = sessions.find((s) => s.id === sessionId)
  const chat = said ?? session?.chat ?? []
  /** The chat on screen, for an Undo that comes later. */
  const now = useRef({ chat, sessionId })
  now.current = { chat, sessionId }
  const open = (id: string | undefined) => {
    run.current++
    setPicked(id)
    setSaid(id ? undefined : [])
    setProposal(undefined)
    setFailed(undefined)
    setPhase(undefined)
  }
  const keepNotes = (next: string[]) => plan.saveMemory({ notes: next, chat: plan.memory?.chat ?? [] })
  /** Shows the chat and saves it under its own id; a first message begins one. */
  const save = (next: ChatLine[]) => {
    const id = sessionId && sessionId !== 'memory' ? sessionId : newSessionId()
    setPicked(id)
    setSaid(next)
    void plan.saveSession(id, sessionToSave(session?.id === id ? session : undefined, next))
  }

  /**
   * Looks for suggested places on the map. Only the ones found near the trip, under the same name, are shown.
   * `settle` finds a good time for a place, or none.
   */
  const findIdeas = async (raw: RawIdea[], ideas: Map<string, Place>, already: Pick[], settle: (place: Place, idea: RawIdea, others: Pick[]) => Pick | undefined) => {
    const picks: Pick[] = []
    let lost = 0
    for (const idea of raw.slice(0, IDEAS)) {
      const query = String(idea?.query ?? '').trim().slice(0, 100)
      if (!query) continue
      const found = pickIdea(query, await searchPlaces(query, plan.near, AbortSignal.timeout(SEARCH_MS)).catch((): PlaceFields[] => []), plan.near)
      const saved = found && findSaved(plan.places, found)
      const others = [...already, ...picks]
      // Already on the calendar, or already in this answer.
      if (saved && (!candidates(plan.places, plan.allItems).includes(saved) || others.some((p) => p.placeId === saved.id))) continue
      const place = saved ?? (found && { ...found, category: (found.category === 'other' && kindFrom(idea.kind)) || found.category, id: `idea:${found.name},${found.lat},${found.lng}` })
      if (place && ideas.has(place.id)) continue
      if (place && !saved) {
        ideas.set(place.id, place)
        await loadHours([place], () => undefined).catch(() => undefined)
      }
      const pick = place && settle(place, idea, others)
      if (pick) picks.push(pick)
      else {
        lost++
        if (place) ideas.delete(place.id)
      }
    }
    return { picks, lost }
  }

  const ask = async (text: string, again = false) => {
    if (phase || plan.offline) return
    const mine = ++run.current
    const talk: ChatLine[] = again ? chat : [...chat, { role: 'user', text }]
    setSaid(talk)
    setFailed(undefined)

    const wish = toRemember(text)
    if (wish) {
      const next = addNotes(notes, [wish])
      const fresh = next.filter((n) => !notes.includes(n))
      if (fresh.length) void keepNotes(next)
      return save([...talk, { role: 'assistant', text: fresh.length ? 'Noted, for every chat about this trip.' : 'I had that one already.', ...(fresh.length && { kept: fresh }) }])
    }

    const { checks, taken, gaps, scope } = lookAt(plan)
    const places = candidates(plan.places, plan.allItems)
    const movers = movable(plan.allItems, scope)
    const live = proposal && !proposal.undo ? proposal : undefined
    const days = dayInfos(plan.allItems, scope, plan.placeMap, plan.titleOf)
    const working = places.length || movers.length ? 'arranging' : 'thinking'
    setPhase(working === 'arranging' ? 'hours' : 'thinking')
    // Without hours the proposal still comes, by the usual times for each kind of place.
    const visited = movers.flatMap((i) => plan.placeMap.get(i.placeId) ?? [])
    const all = [...new Map<string, Place>([...places, ...visited].map((p) => [p.id, p])).values()]
    const known = await loadHours(all, (id, googleId) => plan.updatePlace(id, { googleId })).catch(() => knownHours(all))
    if (mine !== run.current) return
    setPhase(working)

    const finish = (words: string, picks: Pick[] = [], moves: Move[] = [], ideas = new Map<string, Place>(), learned?: string[]) => {
      if (mine !== run.current) return
      const next = addNotes(notes, learned)
      const fresh = next.filter((n) => !notes.includes(n))
      if (fresh.length) void keepNotes(next)
      const same = live && !ideas.size && key(picks, moves) === key(live.picks, live.moves)
      const changes = !same && picks.length + moves.length > 0
      const lines = changes ? inWords(plan, picks, moves, ideas) : []
      if (changes) setProposal({ line: talk.length, picks, moves, ideas, hours: knownHours([...all, ...ideas.values()]), skipped: new Set() })
      setPhase(undefined)
      save([...talk, { role: 'assistant', text: words, ...(lines.length && { plan: lines }), ...(fresh.length && { kept: fresh }) }])
    }
    const here = () => localReply(text, { days, places, hours: known, taken, checks, gaps, today: plan.today })

    try {
      const request = suggestRequest(days, places, known, movers, {
        trip: plan.trip, items: plan.itemMap, places: plan.placeMap, gaps, checks: checkLines(checks).map(clean), ideas: wantsIdeas(text, places),
      })
      const bare = text === FIRST && talk.length === 1
      const answer = await askSuggestion({
        ...request, notes,
        ...(!bare && { current: currentPicks(live?.picks ?? [], places), chat: chatToSend(talk, !live || live.ideas.size > 0) }),
      })
      if (mine !== run.current) return
      const read = [readPicks(answer.picks, days, places, known), readMoves(answer.moves, days, movers, known)] as const
      const unread = (answer.picks?.length ?? 0) + (answer.moves?.length ?? 0) - read[0].length - read[1].length
      const ideas = new Map<string, Place>()
      const settled = (picks: Pick[], moves: Move[]) =>
        withoutClashes(picks, moves, plan.allItems, scope, plan.placeMap, (id) => plan.placeMap.get(id) ?? ideas.get(id))
      const fixed = settled(...read)

      const raw = Array.isArray(answer.ideas) ? answer.ideas : []
      if (raw.length) setPhase('map')
      const found = await findIdeas(raw, ideas, fixed.picks, (place, idea, others) => {
        const hours = knownHours([place])
        const free = (pick: Pick | undefined) => pick && settled([...others, pick], fixed.moves).picks.includes(pick)
        const asked = readPicks([{ ...idea, id: 'p1' }], days, [place], hours)[0]
        if (asked?.time && free(asked)) return asked
        // Its day stands; only the time was no good.
        const [other] = fallbackPicks(days.filter((d) => !asked || d.date === asked.date), [place], hours, taken)
        return free(other) ? { ...other, reason: asked?.reason || other.reason } : undefined
      })
      if (mine !== run.current) return
      const picks = [...fixed.picks, ...found.picks]

      if (!picks.length && !fixed.moves.length && (bare || !answer.note)) {
        // A plan was asked for and none came that holds up.
        const local = here()
        if (local?.picks.length) return finish(local.text, local.picks)
      }
      // Every message gets an answer, even when the model sent no words of its own.
      finish(
        [
          answer.note || (picks.length || fixed.moves.length ? 'Here is the plan as it stands now.' : 'I did not find anything to change.'),
          unread > 0 && `I left out ${unread} that I could not check or that fell outside opening hours.`,
          fixed.clashes > 0 && `I left out ${fixed.clashes} that would run into other plans.`,
          found.lost > 0 && `I left out ${found.lost} ${found.lost === 1 ? 'idea' : 'ideas'} that I could not find on the map near the trip, or fit in.`,
        ].filter(Boolean).join(' '),
        picks, fixed.moves, ideas, answer.remember,
      )
    } catch (error) {
      if (mine !== run.current) return
      const status = (error as { status?: number }).status ?? 0
      const local = here()
      if (status === NOTHING_TO_ARRANGE && local) return finish(local.guess ? `Save a few places and I can arrange them.\n${local.text}` : local.text, local.picks)
      if (local && !local.guess) {
        const why = status === NOT_SET_UP ? 'The assistant is not set up in Cloudflare yet (a Workers AI binding named AI).' : 'The assistant is not answering just now.'
        return finish(local.picks.length ? `${why} ${local.text}` : local.text, local.picks)
      }
      setPhase(undefined)
      setFailed({ text, status })
    }
  }

  const count = (p: Proposal) => [...p.picks.map((x) => x.placeId), ...p.moves.map((x) => x.itemId)].filter((id) => !p.skipped.has(id)).length
  const markDone = (lines: ChatLine[], line: number, done: boolean) => save(lines.map((l, i) => (i === line ? { ...l, done } : l)))

  return {
    chat, notes, phase, failed, proposal, sessions,
    /** True until something is said in this chat on this device. */
    untouched: !said?.length,
    chosen: proposal ? count(proposal) : 0,
    /** The open chat's id; empty for one that has not been saved yet. */
    sessionId: session?.id ?? '',
    send: (text: string) => void ask(text),
    retry: () => failed && void ask(failed.text, true),
    /** Stops waiting, and hands the message back for another try. */
    stop: () => {
      run.current++
      setPhase(undefined)
      setSaid(chat.slice(0, -1))
      return chat.at(-1)?.text ?? ''
    },
    toggle: (id: string) =>
      setProposal((p) => p && { ...p, skipped: new Set(p.skipped.has(id) ? [...p.skipped].filter((x) => x !== id) : [...p.skipped, id]) }),
    forget: (note: string) => keepNotes(notes.filter((n) => n !== note)),
    openSession: (id: string) => open(id),
    /** Begins a chat with nothing said. It is saved with its first message. */
    newSession: () => {
      open(undefined)
      setPicked(newSessionId())
    },
    /** Puts the ticked suggestions on the calendar, saving new places first, and makes the ticked moves. */
    add: () => {
      if (!proposal) return
      const total = count(proposal)
      const added = proposal.picks.filter((p) => !proposal.skipped.has(p.placeId)).flatMap(({ placeId, date, time }) => {
        const idea = proposal.ideas.get(placeId)
        const { id: _, ...fields } = idea ?? plan.placeMap.get(placeId) ?? { id: '' }
        if (!('name' in fields)) return []
        const place = { ...fields, id: idea ? plan.savePlace(fields) : placeId }
        return [plan.addItem(blankItem({ date, time, place }, plan.allItems))]
      })
      const before = proposal.moves.filter((m) => !proposal.skipped.has(m.itemId)).flatMap((move) => {
        const item = plan.itemMap.get(move.itemId)
        if (!item) return []
        void plan.updateItem(item.id, changeStart(item, { ...item.start, date: move.date, time: move.time }))
        return [{ id: item.id, start: item.start, end: item.end }]
      })
      const { line } = proposal
      const undo = () => {
        for (const id of added) void itemStore.remove(plan.trip.id, id).catch(() => undefined)
        for (const { id, ...times } of before) void plan.updateItem(id, times)
        setProposal((p) => (p?.picks === proposal.picks ? { ...p, undo: undefined } : p))
        if (now.current.sessionId === sessionId) markDone(now.current.chat, line, false)
      }
      setProposal({ ...proposal, undo })
      markDone(chat, line, true)
      plan.onDone(before.length ? `${total} ${total === 1 ? 'change' : 'changes'} made` : `${total} added to the plan`, undo)
      plan.setTab('plan')
    },
  }
}

const key = (picks: Pick[], moves: Move[]) =>
  [...picks.map((p) => [p.placeId, p.date, p.time]), ...moves.map((m) => [m.itemId, m.date, m.time])].map((x) => x.join()).sort().join(';')

/** "Fri, Mar 29 · 7:00 PM · River Walk", one line each. */
const inWords = (plan: Planner, picks: Pick[], moves: Move[], ideas: Map<string, Place>) =>
  [
    ...picks.map((p) => ({ ...p, name: (ideas.get(p.placeId) ?? plan.placeMap.get(p.placeId))?.name })),
    ...moves.map((m) => ({ ...m, name: plan.titleOf(plan.itemMap.get(m.itemId)!) })),
  ]
    .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time))
    .map(({ date, time, name }) => [formatDay(date), time && formatTime(time), name].filter(Boolean).join(' · '))

export type Assistant = ReturnType<typeof useAssistant>
