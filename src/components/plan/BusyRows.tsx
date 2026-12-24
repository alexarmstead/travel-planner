import type { Planner } from '../../hooks/usePlanner'
import { formatTime } from '../../lib/times'
import type { BusyRow } from '../../lib/gcal'
import { Icon } from '../Icons'

export const busyText = ({ who, title, time, endTime }: BusyRow) =>
  [`${who}: ${title}`, time && [formatTime(time), endTime && formatTime(endTime)].filter(Boolean).join(' – ')].filter(Boolean).join(' · ')

/** People's own Google Calendar events on a day. They are only shown here, never changed. Several fold into one line. */
export function BusyRows({ plan, day }: { plan: Planner; day: string }) {
  const rows = plan.busyOn(day)
  if (rows.length === 0) return null
  const list = (
    <ul aria-label="From Google Calendar" className="space-y-1 pb-1.5">
      {rows.map((row) => <li key={row.key} className="busy rounded-lg px-3 py-1 text-sm break-words">{busyText(row)}</li>)}
    </ul>
  )
  if (rows.length === 1) return list
  return (
    <details className="busy-fold">
      <summary><Icon name="calendar" className="size-4" />{rows.length} from your calendar<Icon name="chevron" className="size-4" /></summary>
      {list}
    </details>
  )
}
