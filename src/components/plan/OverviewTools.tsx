import { useRef, useState } from 'react'
import { importBackup } from '../../data/backup'
import type { Planner } from '../../hooks/usePlanner'
import { tripHref } from '../../hooks/useRoute'
import { buildBackup, readBackup } from '../../lib/backup'
import { buildIcs } from '../../lib/ics'
import { deliver, fileName } from './deliver'
import { tableNames, type TableKind } from './TableSheet'

/** Tables to copy, a calendar file, and a backup. */
export function OverviewTools({ plan }: { plan: Planner }) {
  const { trip } = plan
  const file = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState('')
  const restore = async (chosen: File | undefined) => {
    if (!chosen) return
    setMessage('')
    try {
      location.hash = tripHref(await importBackup(readBackup(await chosen.text())))
    } catch (error) {
      setMessage((error as Error).message === 'not a backup' ? 'That file is not a Trips backup.' : 'The backup was not imported. Try again.')
    }
  }
  const row = '-mx-3 flex flex-wrap'
  const calendarFile = (
    <button className="btn btn-quiet px-3" onClick={() => deliver(fileName(trip.name, 'ics'), 'text/calendar', buildIcs(trip.name, plan.items, plan.placeMap, plan.titleOf))}>
      {plan.viewer ? 'Add to my calendar' : 'Calendar file'}
    </button>
  )
  // Someone who may only look takes the dates along, and nothing else.
  if (plan.viewer) return <section className={`${row} pt-4 select-none`} aria-label="Files">{calendarFile}</section>
  return (
    <section className="pt-4 select-none" aria-label="Tables and files">
      <h2 className="text-sm text-muted">Tables</h2>
      <div className={row}>
        {(Object.keys(tableNames) as TableKind[]).map((kind) => (
          <button key={kind} className="btn btn-quiet px-3" onClick={() => plan.setSheet({ kind: 'table', table: kind })}>{tableNames[kind]}</button>
        ))}
      </div>
      {plan.google.connected !== undefined && (
        <>
          <h2 className="pt-2 text-sm text-muted">Google Calendar</h2>
          <div className={row}>
            {plan.google.connected ? (
              <>
                <span className="flex min-h-11 items-center px-3">Syncing by itself</span>
                <button className="btn btn-quiet px-3" disabled={plan.offline} onClick={plan.google.disconnect}>Disconnect</button>
              </>
            ) : (
              <button className="btn btn-quiet px-3" disabled={plan.offline} onClick={plan.google.connect}>Connect Google Calendar</button>
            )}
          </div>
        </>
      )}
      <h2 className="pt-2 text-sm text-muted">Files</h2>
      <div className={row}>
        {calendarFile}
        <button className="btn btn-quiet px-3" onClick={() => deliver(fileName(trip.name, 'json'), 'application/json', JSON.stringify(buildBackup(trip, [...plan.places, ...plan.archivedPlaces], plan.allItems, plan.costs), null, 1))}>
          Export backup
        </button>
        <button className="btn btn-quiet px-3" disabled={plan.offline} onClick={() => file.current?.click()}>Import backup (as a new trip)</button>
        <input ref={file} type="file" accept="application/json,.json" className="hidden" aria-label="Backup file" onChange={(e) => {
          void restore(e.target.files?.[0])
          e.target.value = ''
        }} />
      </div>
      <p role="alert" className="text-danger">{message}</p>
    </section>
  )
}
