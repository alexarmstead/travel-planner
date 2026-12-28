import type { PointerEvent } from 'react'
import type { Planner } from '../../hooks/usePlanner'
import { itemCategory } from '../../lib/items'
import { formatTime } from '../../lib/times'
import type { Item } from '../../lib/types'
import { KindIcon } from '../Icons'
import { LockButton } from './LockButton'
import { Marks } from './Marks'
import type { DragMode } from './useGridDrag'

interface Props {
  plan: Planner
  item: Item
  /** Height in minutes, for items on the clock. */
  minutes?: number
  resize?: 'right' | 'bottom'
  onDrag: (e: PointerEvent, item: Item, mode: DragMode) => void
  ignoreClick: () => boolean
  /** The plan a finger or the mouse is holding. */
  lifted?: string
}

export function GridItem({ plan, item, minutes = 0, resize, onDrag, ignoreClick, lifted }: Props) {
  const title = plan.titleOf(item)
  return (
    <div
      className={`plan grid-plan @container relative flex h-full min-h-7 items-start overflow-hidden rounded-lg text-[0.8125rem] leading-tight ${resize === 'right' && plan.carried?.id === item.id ? 'pr-5' : ''}`}
      data-cat={itemCategory(item.type)}
      data-status={item.status}
      data-selected={plan.selection?.itemId === item.id || undefined}
      data-lifted={lifted === item.id || undefined}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => onDrag(e, item, 'move')}
    >
      <button className="flex h-full min-w-0 flex-1 flex-col px-1.5 py-1 text-left" onClick={() => ignoreClick() || plan.openItem(item)}>
        <span className="flex w-full items-start gap-1 font-medium">
          <KindIcon kind={itemCategory(item.type)} className="mt-px hidden size-3.5 @min-[4.5rem]:block" />
          <span className={`min-w-0 flex-1 ${minutes >= 55 ? 'line-clamp-2' : 'block truncate'}`}>{title}</span>
        </span>
        {minutes >= 75 && <span className="block">{formatTime(item.start.time)}</span>}
      </button>
      {/* On the clock the signs sit in the bottom corner, clear of the name; a bar has them beside its lock. */}
      <Marks plan={plan} item={item} className={minutes ? 'absolute right-1 bottom-0.5' : 'self-center pr-0.5'} />
      <span className="hidden @min-[5.5rem]:block"><LockButton plan={plan} item={item} small /></span>
      {resize && !plan.offline && (
        <span
          className={plan.carried?.id === item.id ? `pull ${resize === 'right' ? 'inset-y-0 right-0 w-5 cursor-ew-resize' : 'inset-x-0 bottom-0 h-5 cursor-ns-resize'}` : `absolute hidden pointer-fine:block ${resize === 'right' ? 'inset-y-0 right-0 w-1.5 cursor-ew-resize' : 'inset-x-0 bottom-0 h-1.5 cursor-ns-resize'}`}
          data-resize
          onPointerDown={(e) => {
            e.stopPropagation()
            onDrag(e, item, 'end')
          }}
        />
      )}
    </div>
  )
}
