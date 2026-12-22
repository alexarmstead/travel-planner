import type { ReactNode } from 'react'
import type { Planner } from '../../hooks/usePlanner'
import type { View } from '../../lib/grid'
import type { StatusFilter } from '../../lib/types'

const views: Record<View, string> = { day: 'Day', '3day': '3-day', week: 'Week', agenda: 'Agenda' }
const statuses: Record<StatusFilter, string> = { all: 'All plans', locked: 'Locked in', tentative: 'Tentative' }

export function Toolbar({ plan }: { plan: Planner }) {
  return (
    <div className="flex shrink-0 gap-2 px-4 py-1">
      <Choice label="View" options={views} value={plan.view} onChange={plan.setView} />
      <Choice label="Show" options={statuses} value={plan.status} onChange={plan.setStatus} />
    </div>
  )
}

function Choice<T extends string>({ label, options, value, onChange }: {
  label: string
  options: Record<T, string>
  value: T
  onChange: (value: T) => void
}) {
  return (
    <select className="field select w-auto" aria-label={label} value={value} onChange={(e) => onChange(e.target.value as T)}>
      {(Object.keys(options) as T[]).map((key) => (
        <option key={key} value={key}>{options[key]}</option>
      ))}
    </select>
  )
}

export function Tabs({ plan, className, onPick, children }: {
  plan: Planner
  className: string
  onPick: () => void
  children?: ReactNode
}) {
  return (
    <div className={className}>
      {(['plan', 'places'] as const).map((tab) => (
        <button
          key={tab}
          className="min-h-11 flex-1 border-b-2 border-transparent px-3 font-medium text-muted aria-pressed:border-accent aria-pressed:text-accent"
          aria-pressed={plan.tab === tab}
          onClick={() => {
            plan.setTab(tab)
            onPick()
          }}
        >
          {tab === 'plan' ? 'Plan' : 'Places'}
        </button>
      ))}
      {children}
    </div>
  )
}
