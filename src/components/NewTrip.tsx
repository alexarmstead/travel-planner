import { useState, type FormEvent } from 'react'
import { createTrip } from '../data/trips'
import { tripHref } from '../hooks/useRoute'
import { addDays, daysBetween, formatRange, isTripDate, moveStart, todayIso } from '../lib/dates'
import { Labeled } from './Fields'
import { Sheet } from './Sheet'

export function NewTrip({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState('')
  const [dates, setDates] = useState({ startDate: todayIso(), endDate: addDays(todayIso(), 6) })
  /** One question at a time: where, then when. */
  const [step, setStep] = useState<'where' | 'when'>('where')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const { startDate, endDate } = dates
  const datesOk = isTripDate(startDate) && isTripDate(endDate) && startDate <= endDate

  const changeStart = (next: string) =>
    setDates(isTripDate(next) && datesOk ? moveStart(startDate, endDate, next) : { startDate: next, endDate })

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setMessage('')
    try {
      location.hash = tripHref(await createTrip({ name: name.trim(), startDate, endDate }))
      onClose()
    } catch (error) {
      const denied = (error as { code?: string }).code === 'permission-denied'
      setMessage(denied ? 'This Google account is not allowed to create trips.' : 'The trip was not created. Try again.')
      setBusy(false)
    }
  }

  const days = datesOk ? daysBetween(startDate, endDate) + 1 : 0
  return (
    <Sheet title="New trip" closeLabel="Cancel" onClose={onClose}>
      <div className="steps" aria-hidden><i data-on /><i data-on={step === 'when' || undefined} /></div>
      {step === 'where' ? (
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            if (name.trim()) setStep('when')
          }}
        >
          <h3 className="font-serif text-3xl">Where to?</h3>
          <Labeled label="Name (a town or region helps the search)">
            <input className="field" autoFocus autoComplete="off" enterKeyHint="next" value={name} onChange={(e) => setName(e.target.value)} />
          </Labeled>
          <button className="btn btn-primary w-full" disabled={!name.trim()}>Next</button>
        </form>
      ) : (
        <form className="space-y-4" onSubmit={submit}>
          <h3 className="font-serif text-3xl">When?</h3>
          <div className="grid grid-cols-2 gap-3">
            <Labeled label="Start">
              <input type="date" className="field" value={startDate} onChange={(e) => changeStart(e.target.value)} />
            </Labeled>
            <Labeled label="End">
              <input
                type="date"
                className="field"
                value={endDate}
                min={startDate}
                onChange={(e) => setDates({ startDate, endDate: e.target.value })}
              />
            </Labeled>
          </div>
          {datesOk && <p className="text-muted">{formatRange(startDate, endDate)} · {days} {days === 1 ? 'day' : 'days'}{days > 1 && `, ${days - 1} ${days === 2 ? 'night' : 'nights'}`}</p>}
          <div className="grid grid-cols-[1fr_2fr] gap-2">
            <button type="button" className="btn border border-line" onClick={() => setStep('where')}>Back</button>
            <button className="btn btn-primary" disabled={busy || !name.trim() || !datesOk}>Create trip</button>
          </div>
          <p role="alert" className="text-danger">{message}</p>
        </form>
      )}
    </Sheet>
  )
}
