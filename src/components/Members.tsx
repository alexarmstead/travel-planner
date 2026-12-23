import { useState, type FormEvent } from 'react'
import { addMember, addViewer, isViewer, removeMember, setViewer, type Trip } from '../data/trips'
import { parseEmail } from '../lib/people'
import { Labeled } from './Fields'

interface Props {
  trip: Trip
  email: string
  offline: boolean
  onError: (error: unknown) => void
}

type Role = 'view' | 'edit'
const roles: Record<Role, string> = { view: 'Can view', edit: 'Can edit' }

/** Who the trip is shared with. Someone who can view sees the plan and the places, never prices or booking numbers. */
export function Members({ trip, email, offline, onError }: Props) {
  const [text, setText] = useState('')
  const [role, setRole] = useState<Role>('view')
  const parsed = parseEmail(text)

  const add = (e: FormEvent) => {
    e.preventDefault()
    if (!parsed) return
    ;(role === 'view' ? addViewer : addMember)(trip.id, parsed).catch(onError)
    setText('')
  }

  return (
    <section>
      <form onSubmit={add} className="flex flex-wrap items-end gap-2">
        <div className="min-w-40 flex-1">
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
        <select className="field select w-auto" aria-label="What they can do" value={role} disabled={offline} onChange={(e) => setRole(e.target.value as Role)}>
          {(Object.keys(roles) as Role[]).map((r) => <option key={r} value={r}>{roles[r]}</option>)}
        </select>
        <button className="btn btn-quiet" disabled={offline || !parsed}>Share</button>
      </form>
      <ul className="mt-2" aria-label="Shared with">
        {trip.memberEmails.map((member) => (
          <li key={member} className="flex min-h-11 flex-wrap items-center justify-end gap-x-2">
            <span className="min-w-0 flex-1 basis-40 break-all">{member}</span>
            {member === trip.ownerEmail ? (
              <span className="px-4 text-muted">Owner</span>
            ) : member === email ? (
              <span className="px-4 text-muted">{isViewer(trip, member) ? roles.view : roles.edit}</span>
            ) : (
              <>
                <select
                  className="quiet-select text-muted"
                  aria-label={`What ${member} can do`}
                  value={isViewer(trip, member) ? 'view' : 'edit'}
                  disabled={offline}
                  onChange={(e) => setViewer(trip.id, member, e.target.value === 'view').catch(onError)}
                >
                  {(Object.keys(roles) as Role[]).map((r) => <option key={r} value={r}>{roles[r]}</option>)}
                </select>
                <button
                  className="btn btn-quiet"
                  aria-label={`Remove ${member}`}
                  disabled={offline}
                  onClick={() => removeMember(trip.id, member).catch(onError)}
                >
                  Remove
                </button>
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
