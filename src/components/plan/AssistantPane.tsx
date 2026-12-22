import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { lookAt, type Assistant, type Phase } from '../../hooks/useAssistant'
import type { Planner } from '../../hooks/usePlanner'
import { formatDay } from '../../lib/dates'
import { sessionLabel, type ChatLine } from '../../lib/memory'
import { starters } from '../../lib/reply'
import { candidates, movable } from '../../lib/suggest'
import { Icon } from '../Icons'
import { ChatBox } from './ChatBox'
import { ProposalCard } from './ProposalCard'
import { WorthALook } from './WorthALook'

const doing: Record<Phase, string> = {
  hours: 'Checking opening hours', arranging: 'Arranging your days', thinking: 'Thinking it over', map: 'Looking on the map',
}
const REMEMBER = 'Remember: '
const SHORT_PX = 330
/** From this height the button under a proposal can stay in view and still leave room to read it. */
const TALL_PX = 480

/** The assistant's own tab: a talk about the trip, with what needs a look at its start and proposals along the way. */
export function AssistantPane({ plan, assistant }: { plan: Planner; assistant: Assistant }) {
  const { chat, phase, failed, proposal, notes } = assistant
  const [text, setText] = useState('')
  const [showNotes, setShowNotes] = useState(false)
  const pane = useRef<HTMLElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const lastAsked = useRef<HTMLLIElement>(null)
  const { checks, gaps, taken } = lookAt(plan)

  /** At half height on a small phone the suggestions scroll with the rest, so there is room to read. */
  const [height, setHeight] = useState(TALL_PX)
  const short = height < SHORT_PX
  const tall = height >= TALL_PX
  useLayoutEffect(() => {
    const watcher = new ResizeObserver(([{ contentRect }]) => setHeight(contentRect.height))
    watcher.observe(pane.current!)
    return () => watcher.disconnect()
  }, [])

  // While waiting, the end is in view. An answer is read from the question down.
  useEffect(() => {
    const box = scroller.current!
    const asked = lastAsked.current
    if (!chat.length) box.scrollTop = 0
    else if (phase || failed || assistant.untouched || !asked) box.scrollTop = box.scrollHeight
    else box.scrollTop = (!tall ? asked.nextElementSibling as HTMLElement ?? asked : asked).offsetTop - 8
  }, [chat.length, phase, failed, assistant.sessionId, assistant.untouched])

  const focus = () => pane.current?.querySelector('textarea')?.focus()
  const send = (message: string) => {
    setShowNotes(false)
    setText('')
    assistant.send(message)
  }
  const asks = starters({
    days: plan.days, day: plan.day, today: plan.today, places: candidates(plan.places, plan.allItems), taken, gaps, movable: movable(plan.allItems, plan.days).length,
  })
  const lastUser = chat.findLastIndex((line) => line.role === 'user')

  const chips = assistant.untouched && !phase && asks.length > 0 && !text && (
    <div role="group" aria-label="Ideas to ask" className={`flex shrink-0 gap-1.5 overflow-x-auto pt-1.5 [scrollbar-width:none] ${short ? '-mx-4 px-4' : 'px-3'}`}>
      {asks.map((ask) => <button key={ask} className="ask" disabled={plan.offline} onClick={() => send(ask)}>{ask}</button>)}
    </div>
  )

  return (
    <section ref={pane} aria-label="Assistant" className="flex min-h-0 flex-1 flex-col">
      <header className="flex shrink-0 items-center border-b border-line px-2">
        <select className="quiet-select min-w-0 flex-1" aria-label="Chat" value={assistant.sessionId} disabled={Boolean(phase)} onChange={(e) => e.target.value && assistant.openSession(e.target.value)}>
          {!assistant.sessionId && <option value="">New chat</option>}
          {assistant.sessions.map((s) => <option key={s.id} value={s.id}>{sessionLabel(s)}</option>)}
        </select>
        <select className="quiet-select shrink-0 text-muted" aria-label="About" value={plan.day} onChange={(e) => plan.pickDay(e.target.value)}>
          <option value="">Whole trip</option>
          {plan.days.map((d) => <option key={d} value={d}>{formatDay(d)}</option>)}
        </select>
        <button className="btn btn-quiet w-11 shrink-0 px-0" aria-label="Remembered" title="Remembered" aria-expanded={showNotes} onClick={() => setShowNotes(!showNotes)}><Icon name="note" className="size-5" /></button>
        <button className="btn btn-quiet w-11 shrink-0 px-0" aria-label="New chat" title="New chat" disabled={Boolean(phase) || !assistant.sessionId} onClick={() => { assistant.newSession(); setShowNotes(false) }}><Icon name="edit" className="size-5" /></button>
      </header>

      {showNotes && (
        <div className="max-h-[60%] shrink-0 overflow-y-auto border-b border-line bg-surface px-4 py-1">
          <ul aria-label="Remembered" className="divide-y divide-line">
            {notes.map((note) => (
              <li key={note} className="flex items-center gap-2">
                <span className="min-w-0 flex-1 py-1.5 break-words">{note}</span>
                <button className="btn btn-quiet -mr-3 px-3" aria-label={`Forget: ${note}`} disabled={plan.offline} onClick={() => assistant.forget(note)}>Forget</button>
              </li>
            ))}
          </ul>
          <button className="btn btn-quiet -ml-4" disabled={plan.offline} onClick={() => { setText(REMEMBER); setShowNotes(false); focus() }}>
            {notes.length ? 'Remember something else' : 'Remember something for every chat'}
          </button>
        </div>
      )}

      <div ref={scroller} className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-4">
        {short && !chat.length && chips}
        {!chat.length && checks.length > 0 && (
          <>
            <h2 className={`font-serif text-xl ${short ? 'pt-2' : 'pt-3'}`}>Worth a look</h2>
            <WorthALook plan={plan} checks={checks} />
          </>
        )}
        {chat.length > 0 && (
          <section aria-label="Conversation">
            <ul className="space-y-4 py-3">
              {chat.map((line, i) => (
                <li key={i} ref={i === lastUser ? lastAsked : undefined} className="break-words">
                  <span className="sr-only">{line.role === 'user' ? 'You: ' : 'Assistant: '}</span>
                  {line.role === 'user' ? <p className="said ml-auto w-fit max-w-[85%] rounded-2xl px-3.5 py-2 whitespace-pre-line">{line.text}</p> : <p className="whitespace-pre-line">{line.text}</p>}
                  {proposal?.line === i ? <ProposalCard plan={plan} assistant={assistant} proposal={proposal} latest={i === chat.length - 1} sticky={tall} /> : <Proposed line={line} />}
                  {line.kept && <p className="flex items-start gap-1.5 pt-1.5 text-sm text-muted"><Icon name="note" className="mt-0.5 size-4" /><span className="min-w-0 break-words">{line.kept.join(' · ')}</span></p>}
                </li>
              ))}
            </ul>
            {phase && <p role="status" className="thinking pt-1 pb-3 text-muted">{doing[phase]}…</p>}
            {failed && !phase && (
              <div role="status" className="pt-1 pb-2">
                <p>{failed.status === 503 ? 'The assistant is not set up in Cloudflare yet (a Workers AI binding named AI).' : 'The assistant did not answer. Nothing has changed.'}</p>
                <button className="btn btn-quiet -ml-4" disabled={plan.offline} onClick={assistant.retry}>Try again</button>
              </div>
            )}
          </section>
        )}
        {chat.length > 0 && assistant.untouched && !phase && checks.length > 0 && (
          <details className="group mt-1 border-t border-line">
            <summary className="flex min-h-11 cursor-pointer items-center justify-between font-serif text-lg">
              Worth a look ({checks.length})<Icon name="chevron" className="size-4 rotate-90 text-muted group-open:-rotate-90" />
            </summary>
            <WorthALook plan={plan} checks={checks} />
          </details>
        )}
        {short && chat.length > 0 && chips}
      </div>

      {!short && chips}
      <ChatBox text={text} onText={setText} onSend={() => send(text.trim())} onStop={() => { const back = assistant.stop(); setText((now) => now || back) }} busy={Boolean(phase)} offline={plan.offline} />
    </section>
  )
}

/** A proposal from before, in words. */
function Proposed({ line }: { line: ChatLine }) {
  if (!line.plan?.length) return null
  return (
    <div className="mt-2 border-l-2 border-line pl-3 text-sm text-muted">
      <ul>{line.plan.map((entry) => <li key={entry}>{entry}</li>)}</ul>
      {line.done && <p className="flex items-center gap-1 pt-0.5"><Icon name="check" className="size-4" />Added</p>}
    </div>
  )
}
