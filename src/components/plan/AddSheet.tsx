import { useEffect, useMemo, useRef, useState } from 'react'
import type { Planner } from '../../hooks/usePlanner'
import { usePlanReader } from '../../hooks/usePlanReader'
import { useSearch } from '../../hooks/useSearch'
import { formatDay } from '../../lib/dates'
import { blankItem } from '../../lib/draft'
import { partyNote } from '../../lib/foundPlans'
import { changeEndTime, itemCategory, takesReservation, typeForCategory, typeNames } from '../../lib/items'
import { findMapsLink } from '../../lib/mapsLink'
import { findWebLink } from '../../lib/pageName'
import { listLines } from '../../lib/listText'
import { isLongText, readQuick } from '../../lib/quickText'
import { mergeResults, type Result } from '../../lib/results'
import { candidates } from '../../lib/suggest'
import { formatTime } from '../../lib/times'
import type { ItemFields, ItemType, Place } from '../../lib/types'
import { finishTyping } from '../Fields'
import { Icon } from '../Icons'
import { Sheet } from '../Sheet'
import { DayChips } from './DayChips'
import { FoundPlans } from './FoundPlans'
import { ListAdd } from './ListAdd'
import { PlaceLine } from './PlaceLine'
import { SlotPicker, whenText } from './SlotPicker'

interface Props {
  plan: Planner
  date?: string
  time?: string
  /** Something shared, to read at once. */
  text?: string
  onAdd?: () => void
  onClose: () => void
}

/** The kinds of plan that need more than a place and a time. */
const forms = ['flight', 'stay', 'transfer', 'note', 'activity'] as const
/** Hotels need their nights, and airports a second place. */
const needsMore = ({ category }: Place) => category === 'stay' || category === 'transport'

/** One box for a link, a confirmation or a few words. */
export function AddSheet({ plan, date: startDate = '', time: startTime = '', text: startText = '', onAdd, onClose }: Props) {
  const [text, setText] = useState(startText)
  const [chosen, setChosen] = useState<Place>()
  /** A link names one place; its other matches show only when asked for. */
  const [browsing, setBrowsing] = useState(false)
  const [noWhen, setNoWhen] = useState(false)
  const [bare, setBare] = useState(false)
  const input = useRef<HTMLTextAreaElement>(null)
  useEffect(() => void input.current?.focus(), [])

  /** Several names, one to a line: places to save, not a booking to read. */
  const list = useMemo(() => listLines(text), [text])
  const long = !list && isLongText(text)
  const quick = useMemo(() => readQuick(long || list ? '' : text, plan.days, plan.today), [text, long, list, plan.days, plan.today])
  const link = long || list ? undefined : (findMapsLink(text) ?? findWebLink(text))
  const flight = !link && quick.flightNumber ? quick : undefined
  const { found, busy, message, pinName, when: pageWhen } = useSearch(long || list || flight ? '' : (link ?? quick.query), () => plan.near)
  const plans = usePlanReader(plan, long ? text : '', flight)

  // What the text says beats what a page says, and both beat the hour that was tapped.
  const read = quick.date || quick.time ? quick : pageWhen && plan.days.includes(pageWhen.date) ? pageWhen : undefined
  const date = noWhen ? '' : read?.date || startDate
  const time = noWhen ? '' : read?.time || (read?.date ? '' : startTime)

  const results = useMemo(() => mergeResults(link ? '' : quick.query, plan.places, found), [link, quick.query, plan.places, found])
  const placeOf = ({ place, savedId = '' }: Result): Place => plan.placeMap.get(savedId) ?? {
    ...place,
    id: savedId,
    // "Tasting at Long Table" says what the map does not.
    category: quick.kind && (place.category === 'other' || quick.kind === 'stay') ? itemCategory(quick.kind) : place.category,
  }
  const top = results[0] && placeOf(results[0])
  const place = chosen ?? (link && !browsing ? top : undefined)
  const name = link ? (pinName ?? '') : quick.query

  const more = (type: ItemType): Partial<ItemFields> => {
    const { confirmation = '' } = quick
    return { confirmation, notes: partyNote(quick), ...(confirmation && takesReservation(type) && { reserved: true }) }
  }
  const endOf = (fields: ItemFields) => {
    if (fields.type === 'stay') return quick.endDate && quick.endDate > fields.start.date ? { ...fields.end, date: quick.endDate } : fields.end
    return time && quick.endTime ? changeEndTime(fields, quick.endTime) : fields.end
  }
  const done = () => {
    onAdd?.()
    onClose()
  }
  const addPlace = (to: Place) => {
    const fields = blankItem({ date, time, place: to }, plan.allItems)
    plan.schedulePlace(to, date, time, { ...more(fields.type), end: endOf(fields) })
    done()
  }
  const addBare = (day: string) => {
    const fields = blankItem({ date: day, time, type: quick.kind }, plan.allItems)
    const notes = [partyNote(quick), link].filter(Boolean).join('\n')
    plan.addPlans([{ name, fields: { ...fields, ...more(fields.type), title: name, notes, end: endOf(fields) } }])
    done()
  }
  const choose = (to: Place) => {
    finishTyping()
    if (date && time && !needsMore(to)) addPlace(to)
    else setChosen(to)
  }

  const change = (next: string) => {
    setText(next)
    setChosen(undefined)
    setBrowsing(false)
    setBare(false)
    setEntered(false)
    if (!next) setNoWhen(false)
  }
  const paste = () =>
    navigator.clipboard.readText().then((pasted) => pasted.trim() && change(pasted.trim())).catch(() => input.current?.focus())

  const reading = busy || ((long || flight) && !plans)
  const nothing = !reading && !results.length
  const canAddTop = !place && !reading && date && top && !needsMore(top)
  // Enter can come before the search has answered; then it counts once the answer is there.
  const [entered, setEntered] = useState(false)
  const submit = () => {
    if (reading) return setEntered(true)
    finishTyping()
    if (canAddTop) addPlace(top)
    else if (top && !place) choose(top)
  }
  useEffect(() => {
    if (!entered || reading) return
    setEntered(false)
    submit()
  }, [entered, reading])

  return (
    <Sheet title="Add" closeLabel="Cancel" onClose={onClose}>
      <div className="add-sheet">
        <form
          className="flex items-start rounded-lg border border-line bg-ground focus-within:border-accent"
          onSubmit={(e) => {
            e.preventDefault()
            submit()
          }}
        >
          <textarea
            ref={input}
            rows={long ? 4 : list ? Math.min(list.length, 6) : 1}
            wrap={long ? 'soft' : 'off'}
            className="block min-h-12 min-w-0 flex-1 resize-none overflow-x-hidden bg-transparent px-3 py-3 text-base leading-6 outline-none"
            placeholder="Link, booking, list or a few words"
            aria-label="Link, booking or a few words"
            autoComplete="off"
            autoCorrect="off"
            enterKeyHint="go"
            value={text}
            onChange={(e) => change(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return
              e.preventDefault()
              submit()
            }}
          />
          {text ? (
            <button
              type="button"
              className="grid size-12 shrink-0 place-items-center"
              aria-label="Clear"
              onClick={() => {
                change('')
                input.current?.focus()
              }}
            >
              <Icon name="clear" className="size-5" />
            </button>
          ) : (
            // Some browsers have no clipboard to read.
            typeof navigator.clipboard?.readText === 'function' && (
              <button type="button" className="btn btn-quiet min-h-12 shrink-0 gap-1.5 px-3" aria-label="Paste" onClick={() => void paste()}>
                <Icon name="paste" className="size-5" />
                <span className="min-[40rem]:max-[56rem]:hidden">Paste</span>
              </button>
            )
          )}
        </form>

        {(date || time) && !long && !list && !flight && (
          <button type="button" className="chip mt-2" aria-label={`Remove ${date ? whenText(date, time) : formatTime(time)}`} onClick={() => setNoWhen(true)}>
            <Icon name="calendar" className="size-5" />
            {date ? whenText(date, time) : formatTime(time)}
            <Icon name="clear" className="size-4" />
          </button>
        )}

        <div className="mt-3">
          {list ? (
            <ListAdd key={list.join('\n')} plan={plan} lines={list} onDone={onClose} />
          ) : place ? (
            <>
              <div className="mb-3 flex items-center gap-3"><PlaceLine place={place} /></div>
              <SlotPicker
                key={`${place.id} ${place.name} ${date} ${time}`}
                plan={plan}
                place={place}
                date={date || undefined}
                time={time || undefined}
                endTime={quick.endTime}
                endDate={quick.endDate}
                more={more(typeForCategory(place.category))}
                onDone={done}
              />
              {results.length > 1 && (
                <button
                  className="btn btn-quiet mt-1 w-full"
                  onClick={() => {
                    setChosen(undefined)
                    setBrowsing(true)
                  }}
                >
                  Other matches
                </button>
              )}
            </>
          ) : plans?.length ? (
            <FoundPlans key={text} plan={plan} found={plans} date={date} onDone={done} />
          ) : text.trim() ? (
            <>
              {canAddTop && <button className="btn btn-primary mb-2 w-full py-2" onClick={() => addPlace(top)}>Add {top.name}, {whenText(date, time)}</button>}
              {results.length > 0 && (
                <ul aria-label="Matches" className="divide-y divide-line">
                  {results.map((result) => (
                    <li key={result.letter}>
                      <button className="flex min-h-14 w-full items-center gap-3 py-2 text-left" onClick={() => choose(placeOf(result))}>
                        <PlaceLine place={placeOf(result)} />
                        {result.savedId && <span className="shrink-0 text-sm text-muted">Saved</span>}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {reading && <p role="status" className="py-3 text-muted">Searching…</p>}
              {nothing && (message || long) && <p role="status" className="py-2 text-muted">{message || 'No plans found in that text.'}</p>}
              {name && nothing && !flight && <WithoutPlace plan={plan} name={name} date={date} time={time} until={quick.kind === 'stay' ? quick.endDate : undefined} onAdd={addBare} />}
              {name && !nothing && !reading && (bare
                ? <WithoutPlace plan={plan} name={name} date={date} time={time} until={quick.kind === 'stay' ? quick.endDate : undefined} onAdd={addBare} />
                : <button className="btn btn-quiet mt-1 -ml-4 py-1 text-left" onClick={() => setBare(true)}>Add “{name}” without a place</button>)}
            </>
          ) : (
            <Blank plan={plan} date={date} time={time} onPick={choose} />
          )}
        </div>
      </div>
    </Sheet>
  )
}

/** Something known by its words only. It still needs a day. */
function WithoutPlace({ plan, name, date, time, until, onAdd }: { plan: Planner; name: string; date: string; time: string; until?: string; onAdd: (day: string) => void }) {
  const [picked, setPicked] = useState(plan.focusDay)
  const day = date || picked
  return (
    <div className="pt-2">
      {!date && <DayChips label="Day" days={plan.days} value={day} onChange={setPicked} />}
      <button className="btn btn-primary mt-2 w-full py-2" disabled={plan.offline} onClick={() => onAdd(day)}>
        <span className="min-w-0 break-words">Add “{name}” without a place, {whenText(day, time)}{until && until > day ? ` to ${formatDay(until)}` : ''}</span>
      </button>
    </div>
  )
}

/** Before anything is typed: saved places still waiting for a day, then the kinds of plan that need a form. */
function Blank({ plan, date, time, onPick }: { plan: Planner; date: string; time: string; onPick: (place: Place) => void }) {
  const saved = candidates(plan.places, plan.allItems)
  return (
    <>
      {saved.length > 0 && (
        <ul aria-label="Saved places" className="divide-y divide-line">
          {saved.map((place) => (
            <li key={place.id}>
              <button className="flex min-h-14 w-full items-center gap-3 py-2 text-left" onClick={() => onPick(place)}>
                <PlaceLine place={place} />
                <Icon name="plus" className="size-5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div role="group" aria-label="Fill in a form" className="-mx-2 mt-1 flex flex-wrap pt-1">
        {forms.map((type) => (
          <button key={type} className="btn btn-quiet px-2" onClick={() => plan.newItem({ type, ...(date && { date }), time })}>
            {type === 'activity' ? 'Other' : typeNames[type]}
          </button>
        ))}
      </div>
    </>
  )
}
