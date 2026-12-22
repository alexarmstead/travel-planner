import type { Assistant, Proposal } from '../../hooks/useAssistant'
import type { Planner } from '../../hooks/usePlanner'
import { formatDay } from '../../lib/dates'
import { hoursLine, knowsHours } from '../../lib/hours'
import { itemCategory } from '../../lib/items'
import { kindNames, kindOf } from '../../lib/kinds'
import { formatTime } from '../../lib/times'
import type { Category } from '../../lib/types'
import { Icon, KindIcon } from '../Icons'
import { FromGoogle } from './PlaceHours'

interface Row {
  id: string
  date: string
  time: string
  name: string
  kind: Category
  details: (string | false | undefined)[]
}

/** The proposal in the chat: day by day, each line can be left out, and nothing changes until the button. */
export function ProposalCard({ plan, assistant, proposal, latest, sticky }: {
  plan: Planner
  assistant: Assistant
  proposal: Proposal
  latest: boolean
  /** Keeps the button in view while the days scroll. */
  sticky: boolean
}) {
  const { picks, moves, ideas, hours, skipped, undo } = proposal
  const done = Boolean(undo)
  const openOn = (placeId: string, date: string) => {
    const known = hours.get(placeId)
    const line = knowsHours(known) && hoursLine(known, date)
    return line && `Open ${line}`
  }
  const rows: Row[] = [
    ...picks.flatMap(({ placeId, date, time, reason }) => {
      const place = ideas.get(placeId) ?? plan.placeMap.get(placeId)
      return place ? [{ id: placeId, date, time, name: place.name, kind: kindOf(place.category), details: [ideas.has(placeId) && !done && 'Not saved yet', openOn(placeId, date), reason] }] : []
    }),
    ...moves.flatMap(({ itemId, date, time, reason }) => {
      const item = plan.itemMap.get(itemId)
      if (!item) return []
      const from = [formatDay(item.start.date), item.start.time && formatTime(item.start.time)].filter(Boolean).join(' ')
      return [{ id: itemId, date, time, name: plan.titleOf(item), kind: itemCategory(item.type), details: [!done && `Moves from ${from}`, openOn(item.placeId, date), reason] }]
    }),
  ].filter((row) => !done || !skipped.has(row.id))
  if (!rows.length) return null
  const dates = [...new Set(rows.map((r) => r.date))].sort()
  const known = rows.some((r) => r.details.some((d) => d && d.startsWith('Open ')))
  const count = assistant.chosen
  return (
    <div className="mt-2 rounded-2xl border border-line bg-surface">
      {dates.map((date) => (
        <div key={date} className="border-line px-3 pt-2 pb-1 not-first:border-t">
          <h3 className="font-serif text-lg leading-tight">{formatDay(date)}</h3>
          <ul aria-label={formatDay(date)}>
            {rows.filter((r) => r.date === date).sort((a, b) => a.time.localeCompare(b.time)).map((row) => {
              const out = skipped.has(row.id)
              const body = (
                <>
                  <span data-cat={row.kind} className="badge"><KindIcon kind={row.kind} className="size-4.5" /></span>
                  <span className={`min-w-0 flex-1 leading-snug ${out ? 'opacity-45' : ''}`}>
                    <span className="block break-words"><span className="font-semibold">{row.time && `${formatTime(row.time)} · `}</span>{row.name}</span>
                    <span className="sr-only">{kindNames[row.kind]}</span>
                    <span className="block text-sm break-words text-muted">{row.details.filter(Boolean).join(' · ')}</span>
                  </span>
                </>
              )
              return (
                <li key={row.id}>
                  {done ? <div className="flex min-h-12 items-center gap-3 py-1.5">{body}</div> : (
                    <label className="flex min-h-12 cursor-pointer items-center gap-3 py-1.5">
                      {body}
                      <input type="checkbox" className="size-5 shrink-0 accent-accent" checked={!out} onChange={() => assistant.toggle(row.id)} />
                    </label>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      ))}
      {known && <div className="px-3 pb-2"><FromGoogle /></div>}
      <div className={`flex items-center rounded-b-2xl border-t border-line bg-surface px-3 py-2 ${sticky && !done ? 'sticky bottom-0' : ''}`}>
        {done ? (
          <p role="status" className="flex min-h-11 flex-1 items-center gap-1.5 font-medium text-accent">
            <Icon name="check" className="size-5" />
            <span>{moves.some((m) => !skipped.has(m.itemId)) ? 'Changed' : 'Added'}</span>
            {latest && <button className="btn btn-quiet ml-auto px-3" disabled={plan.offline} onClick={undo}>Undo</button>}
          </p>
        ) : (
          <button className="btn btn-primary flex-1" disabled={plan.offline || Boolean(assistant.phase) || count === 0} onClick={assistant.add}>
            {moves.some((m) => !skipped.has(m.itemId)) ? `Apply ${count} ${count === 1 ? 'change' : 'changes'}` : `Add ${count} to plan`}
          </button>
        )}
      </div>
    </div>
  )
}
