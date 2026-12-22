import type { PointerEvent } from 'react'
import type { Planner } from '../../hooks/usePlanner'
import { itemCategory } from '../../lib/items'
import { formatTime } from '../../lib/times'
import type { Item } from '../../lib/types'
import { LockButton } from './LockButton'
import type { DragMode } from './useGridDrag'

interface Props {
  plan: Planner
  item: Item
  /** Height in minutes, for items on the clock. */
  minutes?: number
  resize?: 'right' | 'bottom'
  onDrag: (e: PointerEvent, item: Item, mode: DragMode) => void
  ignoreClick: () => boolean
}

export function GridItem({ plan, item, minutes = 0, resize, onDrag, ignoreClick }: Props) {
  const title = plan.titleOf(item)
  return (
    <div
      className="plan @container relative flex h-full min-h-7 items-start overflow-hidden rounded-md text-[0.8125rem] leading-tight"
      data-cat={itemCategory(item.type)}
      data-status={item.status}
      data-selected={plan.selection?.itemId === item.id || undefined}
      onPointerDown={(e) => onDrag(e, item, 'move')}
    >
      <button className="flex h-full min-w-0 flex-1 flex-col px-1.5 py-1 text-left" onClick={() => ignoreClick() || plan.openItem(item)}>
        <span className="w-full font-medium">
          <span className={minutes >= 55 ? 'line-clamp-2 break-words' : 'block truncate'}>{title}</span>
        </span>
        {minutes >= 75 && <span className="block">{formatTime(item.start.time)}</span>}
      </button>
      <span className="hidden @min-[5.5rem]:block"><LockButton plan={plan} item={item} small /></span>
      {resize && !plan.offline && (
        <span
          className={`absolute hidden pointer-fine:block ${resize === 'right' ? 'inset-y-0 right-0 w-1.5 cursor-ew-resize' : 'inset-x-0 bottom-0 h-1.5 cursor-ns-resize'}`}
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
