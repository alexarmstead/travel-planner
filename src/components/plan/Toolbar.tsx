import type { ReactNode } from 'react'
import { Icon, type IconName } from '../Icons'
import { PlaceTray } from './PlaceTray'
import type { Planner, Tab } from '../../hooks/usePlanner'
import type { View } from '../../lib/grid'
import type { StatusFilter } from '../../lib/types'

const views: Record<View, string> = { day: 'Day', '3day': '3-day', '7day': 'Trip days', week: 'Week', trip: 'Whole trip', agenda: 'Agenda' }
const statuses: Record<StatusFilter, string> = { all: 'All plans', locked: 'Locked in', tentative: 'Tentative' }

/** One row above the plan: how to look at it, and the places still waiting for a day. */
export function PlanBar({ plan }: { plan: Planner }) {
  return (
    <div className="flex shrink-0 items-center pl-3">
      <ViewChoice plan={plan} />
      <PlaceTray plan={plan} />
    </div>
  )
}

/** How to look at the plan, behind one icon. */
export const ViewChoice = ({ plan }: { plan: Planner }) => <IconChoice label="View" icon="views" options={views} value={plan.view} onChange={plan.setView} />

/** A choice behind an icon. The list that opens is the phone's own. */
function IconChoice<T extends string>({ label, icon, options, value, onChange }: ChoiceProps<T> & { icon: IconName }) {
  return (
    <span className={`relative grid size-11 shrink-0 place-items-center rounded-full focus-within:outline-2 text-accent focus-within:outline-accent`}>
      <Icon name={icon} className="size-5" />
      <select className="absolute inset-0 cursor-pointer appearance-none text-base opacity-0" aria-label={label} value={value} onChange={(e) => onChange(e.target.value as T)}>
        {(Object.keys(options) as T[]).map((key) => (
          <option key={key} value={key}>{options[key]}</option>
        ))}
      </select>
    </span>
  )
}

/** What the header says while only some plans show, so a filter set in the details is never forgotten. */
export const showingOnly = (plan: Planner) => (plan.status === 'all' ? '' : `${statuses[plan.status]} only`)

export const ShowChoice = ({ plan }: { plan: Planner }) => (
  <Choice label="Show" options={statuses} value={plan.status} onChange={plan.setStatus} />
)

interface ChoiceProps<T extends string> {
  label: string
  options: Record<T, string>
  value: T
  onChange: (value: T) => void
}

function Choice<T extends string>({ label, options, value, onChange }: ChoiceProps<T>) {
  return (
    <select className="choice" aria-label={label} value={value} onChange={(e) => onChange(e.target.value as T)}>
      {(Object.keys(options) as T[]).map((key) => (
        <option key={key} value={key}>{options[key]}</option>
      ))}
    </select>
  )
}

const tabs: Record<Tab, [string, IconName]> = {
  plan: ['Plan', 'calendar'], places: ['Places', 'bookmark'], assistant: ['Assistant', 'spark'], costs: ['Costs', 'coins'], overview: ['Overview', 'book'],
}

/** Tabs that hold what is not shown to someone who may only look. */
const PRIVATE: Tab[] = ['assistant', 'costs']

/** Along the bottom of a phone each tab has its icon; beside a map, words are enough. */
export function Tabs({ plan, className, icons, onPick, children }: {
  plan: Planner
  className: string
  icons?: boolean
  onPick: () => void
  children?: ReactNode
}) {
  return (
    <div className={className}>
      {(Object.keys(tabs) as Tab[]).filter((tab) => !plan.viewer || !PRIVATE.includes(tab)).map((tab) => (
        <button
          key={tab}
          className={icons ? 'tab' : 'min-h-11 flex-1 shrink-0 border-b-2 border-transparent px-1 font-medium text-muted aria-pressed:border-accent aria-pressed:text-accent @max-[26rem]:px-2 @max-[26rem]:text-sm'}
          aria-pressed={plan.tab === tab}
          onClick={() => {
            plan.setTab(tab)
            onPick()
          }}
        >
          {icons && <span><Icon name={tabs[tab][1]} /></span>}
          {tabs[tab][0]}
        </button>
      ))}
      {children}
    </div>
  )
}
