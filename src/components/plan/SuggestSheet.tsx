import { useEffect, useMemo, useState } from 'react'
import type { Planner } from '../../hooks/usePlanner'
import { askSuggestion } from '../../data/worker'
import { loadHours } from '../../hooks/useHours'
import { hoursLine, knowsHours } from '../../lib/hours'
import { formatDay } from '../../lib/dates'
import { addNotes, recentChat } from '../../lib/memory'
import { kindNames } from '../../lib/kinds'
import { candidates, currentPicks, dayInfos, fallbackPicks, readPicks, suggestRequest, type HoursMap, type Pick } from '../../lib/suggest'
import { formatTime } from '../../lib/times'
import { Sheet } from '../Sheet'
import { FromGoogle } from './PlaceHours'
import { SuggestChat, type ChatLine } from './SuggestChat'

/** Proposes days and times for saved places. Nothing is added until it is asked for. */
export function SuggestSheet({ plan, onClose }: { plan: Planner; onClose: () => void }) {
  // Fixed when the sheet opens, so adding plans elsewhere does not reshuffle the proposal.
  const { days, places } = useMemo(() => ({
    days: dayInfos(plan.allItems, plan.day ? [plan.day] : plan.days, plan.placeMap, plan.titleOf),
    places: candidates(plan.places, plan.allItems),
  }), [])
  const [picks, setPicks] = useState<Pick[]>()
  /** Why the assistant gave no answer: 503 means it is not set up in Cloudflare. */
  const [plain, setPlain] = useState<number>()
  const [hours, setHours] = useState<HoursMap>(new Map())
  // The talk and the preferences are kept with the trip, so they are here again next time, for both travelers.
  const notes = plan.memory?.notes ?? []
  const [chat, setChat] = useState<ChatLine[]>(plan.memory?.chat ?? [])
  const [revising, setRevising] = useState(false)
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(new Set())

  useEffect(() => {
    if (!places.length) return setPicks([])
    let open = true
    const arrange = async () => {
      // Without hours the proposal still comes, by the usual times for each kind of place.
      const known = await loadHours(places, (id, googleId) => plan.updatePlace(id, { googleId })).catch((): HoursMap => new Map())
      const found = await askSuggestion({ ...suggestRequest(days, places, known), notes })
        .then((answer) => {
          if (open && answer.note) setChat((old) => [...old, { role: 'assistant', text: answer.note! }])
          return readPicks(answer.picks, days, places, known)
        })
        .then((list) => (list.length ? list : Promise.reject({ status: 0 })))
        .catch((error: { status?: number }) => {
          if (open) setPlain(error.status ?? 0)
          return fallbackPicks(days, places, known)
        })
      if (!open) return
      setHours(known)
      setPicks(found)
    }
    void arrange()
    return () => void (open = false)
  }, [])

  /** Sends what was said so far and takes the revised plan, checked like the first one. */
  const revise = async (text: string) => {
    const said: ChatLine[] = [...chat, { role: 'user', text }]
    setChat(said)
    setRevising(true)
    const reply = (line: string, learned?: string[]) => {
      const next: ChatLine[] = [...said, { role: 'assistant', text: line }]
      setChat(next)
      if (learned) void plan.saveMemory({ notes: addNotes(notes, learned), chat: recentChat(next) })
    }
    try {
      const answer = await askSuggestion({ ...suggestRequest(days, places, hours), notes, current: currentPicks(picks ?? [], places), chat: recentChat(said) })
      const found = readPicks(answer.picks, days, places, hours)
      const dropped = answer.picks.length - found.length
      setPicks(found)
      setSkipped(new Set())
      setPlain(undefined)
      reply([answer.note || 'Here is the revised plan.', dropped > 0 && `I left out ${dropped} that I could not check or that fell outside opening hours.`].filter(Boolean).join(' '), answer.remember ?? [])
    } catch {
      reply('I could not answer just now. The plan is unchanged; try again in a moment.')
    }
    setRevising(false)
  }

  const chosen = picks?.filter((p) => !skipped.has(p.placeId)) ?? []
  const toggle = (id: string) => setSkipped((old) => new Set(old.has(id) ? [...old].filter((x) => x !== id) : [...old, id]))
  const add = () => {
    for (const pick of chosen) plan.dropPlace(plan.placeMap.get(pick.placeId)!, pick.date, pick.time)
    onClose()
  }
  const dates = [...new Set(picks?.map((p) => p.date))]

  return (
    <Sheet title="Suggested plan" closeLabel="Cancel" onClose={onClose}>
      {!picks && <p role="status" className="py-6 text-muted">Thinking…</p>}
      {picks && places.length === 0 && <p className="py-6 text-muted">Save some places first.</p>}
      {picks && places.length > 0 && picks.length === 0 && <p className="py-6 text-muted">No day suits these places.</p>}
      {plain !== undefined && picks && picks.length > 0 && (
        <p className="pb-2 text-sm text-muted">
          {plain === 503 ? 'The assistant is not set up in Cloudflare yet (a Workers AI binding named AI).' : 'The assistant is not answering.'} This goes by distance, kind and opening hours.
        </p>
      )}
      {dates.map((date) => (
        <section key={date} className="pt-2">
          <h3 className="font-serif text-lg">{formatDay(date)}</h3>
          <ul aria-label={formatDay(date)} className="divide-y divide-line">
            {picks!.filter((p) => p.date === date).map((pick) => {
              const place = plan.placeMap.get(pick.placeId)
              const known = hours.get(pick.placeId)
              const open = knowsHours(known) && hoursLine(known, pick.date)
              return place && (
                <li key={pick.placeId}>
                  <label className="flex min-h-12 items-center gap-3 py-1.5">
                    <input type="checkbox" className="size-5 shrink-0 accent-accent" checked={!skipped.has(pick.placeId)} onChange={() => toggle(pick.placeId)} />
                    <span className="min-w-0 flex-1">
                      <span className="block break-words">{[pick.time && formatTime(pick.time), place.name].filter(Boolean).join(' · ')}</span>
                      <span className="block text-sm break-words text-muted">{[kindNames[place.category], open && `Open ${open}`, pick.reason].filter(Boolean).join(' · ')}</span>
                    </span>
                  </label>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
      {picks && places.length > 0 && plain !== 503 && <SuggestChat lines={chat} busy={revising} disabled={plan.offline} onSend={revise} />}
      {notes.length > 0 && (
        <section className="pt-4">
          <h3 className="text-sm text-muted">Remembered</h3>
          <ul aria-label="Remembered" className="divide-y divide-line">
            {notes.map((note) => (
              <li key={note} className="flex items-center gap-2">
                <span className="min-w-0 flex-1 py-1.5 break-words">{note}</span>
                <button className="btn btn-quiet px-3" aria-label={`Forget: ${note}`} disabled={plan.offline} onClick={() => plan.saveMemory({ notes: notes.filter((n) => n !== note), chat: recentChat(chat) })}>
                  Forget
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {picks && hours.size > 0 && <div className="pt-2"><FromGoogle /></div>}
      {picks && picks.length > 0 && (
        <button className="btn btn-primary mt-4 w-full" disabled={plan.offline || revising || chosen.length === 0} onClick={add}>
          Add {chosen.length} to plan
        </button>
      )}
    </Sheet>
  )
}
