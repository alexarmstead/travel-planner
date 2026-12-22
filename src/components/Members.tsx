import { useState, type FormEvent } from 'react'
import { addMember, removeMember, type Trip } from '../data/trips'
import { parseEmail } from '../lib/people'
import { Labeled } from './Fields'

interface Props {
  trip: Trip
  email: string
  offline: boolean
  onError: (error: unknown) => void
}

export function Members({ trip, email, offline, onError }: Props) {
  const [text, setText] = useState('')
  const parsed = parseEmail(text)

  const add = (e: FormEvent) => {
    e.preventDefault()
    if (!parsed) return
    addMember(trip.id, parsed).catch(onError)
    setText('')
  }

  return (
    <section>
      <form onSubmit={add} className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <Labeled label="Share with (Google email)">
            <input
              type="email"
              className="field"
              autoCapitalize="none"
              autoComplete="off"
              value={text}
              disabled={offline}
              onChange={(e) => setText(e.target.value)}
            />
          </Labeled>
        </div>
        <button className="btn btn-quiet" disabled={offline || !parsed}>Add</button>
      </form>
      <ul className="mt-2">
        {trip.memberEmails.map((member) => (
          <li key={member} className="flex min-h-11 items-center justify-between gap-2">
            <span className="min-w-0 break-all">{member}</span>
            {member === trip.ownerEmail ? (
              <span className="px-4 text-muted">Owner</span>
            ) : (
              member !== email && (
                <button
                  className="btn btn-quiet"
                  aria-label={`Remove ${member}`}
                  disabled={offline}
                  onClick={() => removeMember(trip.id, member).catch(onError)}
                >
                  Remove
                </button>
              )
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
