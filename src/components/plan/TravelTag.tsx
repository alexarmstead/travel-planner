import type { Planner } from '../../hooks/usePlanner'
import type { Block } from '../../lib/grid'
import { homeDrive, type Leg } from '../../lib/travel'
import { formatTime } from '../../lib/times'
import { Icon } from '../Icons'
import { Tight } from './TravelRow'
import { HOUR_PX } from './useGridDrag'

const TAG_MIN = 22

/** Travel time in the space above a plan on the clock. A short gap has room for "Tight" only. */
export function TravelTag({ plan, leg, block }: { plan: Planner; leg: Leg; block: Block }) {
  const { text, tight } = plan.travel.timeOf(leg)
  const room = leg.gap === null ? block.top >= TAG_MIN : leg.gap >= TAG_MIN
  if (!text || (!room && !tight)) return null
  return (
    <button
      className="absolute z-[1] flex h-4 items-center gap-1 overflow-hidden px-1 text-[0.6875rem] whitespace-nowrap text-muted"
      style={{ top: (block.top / 60) * HOUR_PX - 16, left: `${(block.column / block.columns) * 100}%`, maxWidth: `${100 / block.columns}%` }}
      aria-label={`${text} to ${leg.to.name}${tight ? ', tight' : ''}`}
      onClick={() => plan.openTravel(leg)}
    >
      {tight && <Tight />}
      {room && <span className="overflow-hidden">{text.split(' · ')[0]}</span>}
    </button>
  )
}

/** After the last plan on the clock: the way back to tonight's hotel, always there, with its time once that is known. */
export function BackTag({ plan, leg, block }: { plan: Planner; leg: Leg; block: Block }) {
  const { text, tight } = plan.travel.timeOf(leg)
  const way = text.split(' · ')[0]
  return (
    <button
      className="absolute inset-x-0 z-[1] flex h-5 items-center gap-1 overflow-hidden px-1 text-[0.6875rem] whitespace-nowrap text-muted"
      style={{ top: ((block.top + block.height) / 60) * HOUR_PX + 1 }}
      aria-label={`${way || 'Way'} back to ${leg.to.name}${tight ? ', tight' : ''}`}
      disabled={plan.offline}
      onClick={() => plan.openTravel(leg)}
    >
      {tight && <Tight />}
      <Icon name={plan.travel.timeOf(leg).mode === 'walk' ? 'walk' : 'car'} className="size-3.5 shrink-0" />
      <span className="truncate">{way ? `${way} to ${leg.to.name}` : `To ${leg.to.name}`}</span>
    </button>
  )
}

/** The minute of a day that the drive from home, or back to it, can go by when its own stop has no time. */
export const nearHome = (leg: Leg, blocks: Block[]) =>
  blocks.length ? (leg.from.id === 'home' ? Math.min(...blocks.map((b) => b.top)) : Math.max(...blocks.map((b) => b.top + b.height))) : undefined

/** The drive from home, or back to it, as a stretch of the clock as long as the drive itself. */
export function HomeDriveBlock({ plan, leg, day, blocks }: { plan: Planner; leg: Leg; day: string; blocks: Block[] }) {
  const { text, minutes } = plan.travel.timeOf(leg)
  const drive = homeDrive(leg, minutes, day, nearHome(leg, blocks))
  if (!drive) return null
  const way = text.split(' · ')[0]
  const label = drive.leaving ? `Leave home ${formatTime(drive.time.time)}` : `Home ${formatTime(drive.time.time)}`
  return (
    <button
      className="drive absolute inset-x-px z-[1] flex flex-col items-start overflow-hidden rounded-lg px-1.5 py-1 text-left text-[0.75rem] leading-tight"
      style={{ top: (drive.top / 60) * HOUR_PX, height: Math.max(22, (drive.height / 60) * HOUR_PX) }}
      aria-label={`${label}, ${way}`}
      disabled={plan.offline}
      onClick={() => plan.openTravel(leg)}
    >
      {/* A day's column can be narrow, so the time has a line to itself. */}
      <span className="flex w-full items-center gap-1 font-medium"><Icon name="car" className="size-3.5 shrink-0" /><span className="truncate">{drive.leaving ? 'Leave home' : 'Home'}</span></span>
      {drive.height >= 40 && <span className="w-full truncate font-medium">{formatTime(drive.time.time)}</span>}
      {drive.height >= 65 && <span className="w-full truncate">{way.replace(' drive', '')}</span>}
    </button>
  )
}

/**
 * A day's drives that the clock has no time for, in the row of plans without one: from home and back to it,
 * and back to the hotel on a day with nothing on the clock. So a drive shows whatever times are missing.
 */
export function LooseDrives({ plan, day, blocks, back }: { plan: Planner; day: string; blocks: Block[]; back?: Leg }) {
  const legs = plan.travel.legsOn(day)
  const home = legs.filter((leg) => {
    if (leg.from.id !== 'home' && leg.to.id !== 'home') return false
    return !homeDrive(leg, plan.travel.timeOf(leg).minutes, day, nearHome(leg, blocks))
  })
  const shown = [...home, ...(back && !blocks.length ? [back] : [])]
  return shown.map((leg) => {
    const way = plan.travel.timeOf(leg).text.split(' · ')[0]
    const name = leg.from.id === 'home' ? 'Leave home' : leg.to.id === 'home' ? 'Home' : `To ${leg.to.name}`
    return (
      <button
        key={`${leg.from.id}-${leg.to.id}`}
        className="drive flex min-h-7 w-full items-start gap-1 overflow-hidden rounded-lg px-1.5 py-1 text-left text-[0.75rem] leading-tight"
        aria-label={`${name}${way ? `, ${way}` : ''}`}
        disabled={plan.offline}
        onClick={() => plan.openTravel(leg)}
      >
        <Icon name="car" className="size-3.5 shrink-0" />
        {/* A day's column can be narrow: the words wrap rather than cut off. */}
        <span className="min-w-0"><span className="font-medium">{name}</span>{way ? ` ${way.replace(' drive', '')}` : ''}</span>
      </button>
    )
  })
}
