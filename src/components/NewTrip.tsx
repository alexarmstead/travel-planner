import { useState, type FormEvent } from 'react'
import { createTrip } from '../data/trips'
import { tripHref } from '../hooks/useRoute'
import { addDays, isTripDate, moveStart, todayIso } from '../lib/dates'
import { Labeled } from './Fields'
import { Sheet } from './Sheet'

export function NewTrip({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState('')
  const [dates, setDates] = useState({ startDate: todayIso(), endDate: addDays(todayIso(), 6) })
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

  return (
    <Sheet title="New trip" closeLabel="Cancel" onClose={onClose}>
      <form className="space-y-4" onSubmit={submit}>
        <Labeled label="Name">
          <input className="field" autoFocus autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />
        </Labeled>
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
        <button className="btn btn-primary w-full" disabled={busy || !name.trim() || !datesOk}>
          Create trip
        </button>
        <p role="alert" className="text-danger">{message}</p>
      </form>
    </Sheet>
  )
}
