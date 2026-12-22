import { useState } from 'react'
import type { Planner } from '../../hooks/usePlanner'
import type { Check, CheckKind } from '../../lib/checks'
import { formatDay } from '../../lib/dates'
import { itemCategory } from '../../lib/items'
import { formatTime } from '../../lib/times'
import { Icon, KindIcon, type IconName } from '../Icons'
import { GoogleName } from './GoogleMapsLink'

const FIRST = 5
const icons: Partial<Record<CheckKind, IconName>> = { payment: 'coins', overlap: 'clock', tight: 'clock', empty: 'calendar', unplaced: 'bookmark' }

/** What the trip still needs, each a tap away from where it is put right. */
export function WorthALook({ plan, checks }: { plan: Planner; checks: Check[] }) {
  const [all, setAll] = useState(false)
  const open = (check: Check) => {
    const item = plan.itemMap.get(check.itemId ?? '')
    if (item) return plan.openItem(item)
    if (check.costId) return plan.setSheet({ kind: 'cost', id: check.costId })
    if (check.action === 'day' && check.date) plan.pickDay(check.date)
    plan.setTab(check.action === 'places' ? 'places' : 'plan')
  }
  return (
    <>
      <ul aria-label="Worth a look" className="divide-y divide-line">
        {(all ? checks : checks.slice(0, FIRST)).map((check) => {
          const item = plan.itemMap.get(check.itemId ?? '')
          const icon = icons[check.kind]
          const cat = check.kind === 'hotel' ? 'stay' : item ? itemCategory(item.type) : 'transport'
          return (
            <li key={check.id}>
              <button className="flex min-h-12 w-full items-center gap-3 py-1.5 text-left hover:bg-line/30" onClick={() => open(check)}>
                <span data-cat={cat} className="badge">{icon ? <Icon name={icon} className="size-4.5" /> : <KindIcon kind={cat} className="size-4.5" />}</span>
                <span className="min-w-0 flex-1">
                  <span className="block leading-snug break-words">{check.text}</span>
                  {check.date && (
                    <span className="block text-sm text-muted">
                      {[check.kind === 'payment' ? `Due ${formatDay(check.date)}` : formatDay(check.date), check.time && formatTime(check.time)].filter(Boolean).join(' · ')}
                      {check.kind === 'shut' && <> · <GoogleName /></>}
                    </span>
                  )}
                </span>
                <Icon name="chevron" className="size-4 text-muted" />
              </button>
            </li>
          )
        })}
      </ul>
      {checks.length > FIRST && !all && <button className="btn btn-quiet -ml-4" onClick={() => setAll(true)}>Show all {checks.length}</button>}
    </>
  )
}
