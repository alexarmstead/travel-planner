import type { Assistant } from '../../hooks/useAssistant'
import type { Planner } from '../../hooks/usePlanner'
import { formatDay } from '../../lib/dates'
import { hoursLine, knowsHours } from '../../lib/hours'
import { sessionLabel } from '../../lib/memory'
import { kindNames } from '../../lib/kinds'
import { formatTime } from '../../lib/times'
import { FromGoogle } from './PlaceHours'
import { SuggestChat } from './SuggestChat'

/** The assistant's own tab: its proposal, the talk about it, and what it remembers. */
export function AssistantPane({ plan, assistant }: { plan: Planner; assistant: Assistant }) {
  const { picks, moves, busy, plain, hours, chosen, chosenMoves, notes } = assistant
  const dates = [...new Set([...(picks ?? []), ...moves].map((p) => p.date))].sort()
  const count = chosen.length + chosenMoves.length
  const proposed = (picks?.length ?? 0) + moves.length
  const off = plain === 503
  return (
    <section aria-label="Assistant" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-8">
      <div className="flex items-center gap-2 pt-2">
        <select className="field select min-w-0 flex-1" aria-label="Chat" value={assistant.sessionId} disabled={busy} onChange={(e) => e.target.value && assistant.openSession(e.target.value)}>
          {!assistant.sessionId && <option value="">New chat</option>}
          {assistant.sessions.map((s) => <option key={s.id} value={s.id}>{sessionLabel(s)}</option>)}
        </select>
        <button className="btn btn-quiet shrink-0 px-3" disabled={busy || !assistant.sessionId} onClick={assistant.newSession}>New chat</button>
      </div>
      <p className="pt-2 text-muted">{assistant.scope ? `For ${formatDay(assistant.scope)}` : 'For the whole trip'}</p>
      {!assistant.hasWork && <p className="py-4 text-muted">Save some places first.</p>}
      {off && <p className="py-2 text-sm text-muted">The assistant is not set up in Cloudflare yet (a Workers AI binding named AI). This goes by distance, kind and opening hours.</p>}
      {plain !== undefined && !off && picks && picks.length > 0 && <p className="py-2 text-sm text-muted">The assistant is not answering. This goes by distance, kind and opening hours.</p>}
      {picks && assistant.hasPlaces && proposed === 0 && !busy && plain !== undefined && <p className="py-4 text-muted">No day suits these places.</p>}

      {dates.map((date) => (
        <div key={date} className="pt-2">
          <h2 className="font-serif text-lg">{formatDay(date)}</h2>
          <ul aria-label={formatDay(date)} className="divide-y divide-line">
            {picks!.filter((p) => p.date === date).map((pick) => {
              const place = plan.placeMap.get(pick.placeId)
              const known = hours.get(pick.placeId)
              const open = knowsHours(known) && hoursLine(known, pick.date)
              return place && (
                <li key={pick.placeId}>
                  <label className="flex min-h-12 items-center gap-3 py-1.5">
                    <input type="checkbox" className="size-5 shrink-0 accent-accent" checked={!assistant.skipped.has(pick.placeId)} onChange={() => assistant.toggle(pick.placeId)} />
                    <span className="min-w-0 flex-1">
                      <span className="block break-words">{[pick.time && formatTime(pick.time), place.name].filter(Boolean).join(' · ')}</span>
                      <span className="block text-sm break-words text-muted">{[kindNames[place.category], open && `Open ${open}`, pick.reason].filter(Boolean).join(' · ')}</span>
                    </span>
                  </label>
                </li>
              )
            })}
            {moves.filter((m) => m.date === date).map((move) => {
              const item = plan.itemMap.get(move.itemId)
              const known = item && hours.get(item.placeId)
              const open = knowsHours(known) && hoursLine(known, move.date)
              const from = item && [formatDay(item.start.date), item.start.time && formatTime(item.start.time)].filter(Boolean).join(' ')
              return item && (
                <li key={move.itemId}>
                  <label className="flex min-h-12 items-center gap-3 py-1.5">
                    <input type="checkbox" className="size-5 shrink-0 accent-accent" checked={!assistant.skipped.has(move.itemId)} onChange={() => assistant.toggle(move.itemId)} />
                    <span className="min-w-0 flex-1">
                      <span className="block break-words">{formatTime(move.time)} · {plan.titleOf(item)}</span>
                      <span className="block text-sm break-words text-muted">{[`Moves from ${from}`, open && `Open ${open}`, move.reason].filter(Boolean).join(' · ')}</span>
                    </span>
                  </label>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
      {picks && hours.size > 0 && proposed > 0 && <div className="pt-2"><FromGoogle /></div>}

      {assistant.hasWork && (
        <div className="flex flex-wrap gap-2 pt-3">
          {proposed > 0 && (
            <button className="btn btn-primary flex-1" disabled={plan.offline || busy || count === 0} onClick={assistant.add}>
              {chosenMoves.length ? `Apply ${count} ${count === 1 ? 'change' : 'changes'}` : `Add ${count} to plan`}
            </button>
          )}
          <button className={`btn flex-1 ${proposed ? 'btn-quiet' : 'btn-primary'}`} disabled={plan.offline || busy} onClick={assistant.suggest}>
            {picks ? 'Suggest again' : 'Suggest a plan'}
          </button>
        </div>
      )}

      {assistant.hasWork && !off && <SuggestChat lines={assistant.chat} busy={busy} disabled={plan.offline} onSend={assistant.revise} />}
      {off && busy && <p role="status" className="pt-3 text-muted">Thinking…</p>}

      {notes.length > 0 && (
        <div className="pt-4">
          <h2 className="text-sm text-muted">Remembered</h2>
          <ul aria-label="Remembered" className="divide-y divide-line">
            {notes.map((note) => (
              <li key={note} className="flex items-center gap-2">
                <span className="min-w-0 flex-1 py-1.5 break-words">{note}</span>
                <button className="btn btn-quiet px-3" aria-label={`Forget: ${note}`} disabled={plan.offline} onClick={() => assistant.forget(note)}>Forget</button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
