import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from 'react'
import type { Planner } from '../../hooks/usePlanner'
import { isBar, resizeItem } from '../../lib/grid'
import { changeStart, moveItem } from '../../lib/items'
import { toTime } from '../../lib/times'
import type { Item } from '../../lib/types'

export const HOUR_PX = 48
export const LABEL_PX = 44
const STEP_MIN = 15
const THRESHOLD_PX = 4

export type DragMode = 'move' | 'end'
type Change = Pick<Item, 'start' | 'end'>

/** Mouse dragging for the time grid. Fingers scroll instead; on a phone, times change in the item's sheet. */
export function useGridDrag(plan: Planner, days: string[], scroller: RefObject<HTMLDivElement | null>) {
  const [preview, setPreview] = useState<{ id: string; change: Change }>()
  const dragged = useRef(false)
  const stop = useRef<() => void>(undefined)
  useEffect(() => () => stop.current?.(), [])

  const start = (e: ReactPointerEvent, item: Item, mode: DragMode) => {
    if (plan.offline || e.pointerType !== 'mouse' || e.button !== 0 || !scroller.current) return
    const grid = scroller.current
    const scrolled = grid.scrollTop
    const column = (grid.clientWidth - LABEL_PX) / days.length
    const from = { x: e.clientX, y: e.clientY }
    const at = days.indexOf(item.start.date)
    let change: Change | undefined

    const onMove = (m: PointerEvent) => {
      const [dx, dy] = [m.clientX - from.x, m.clientY - from.y]
      if (!change && Math.hypot(dx, dy) < THRESHOLD_PX) return
      const timed = !isBar(item) && item.start.time !== ''
      const minutes = timed ? Math.round(((dy + grid.scrollTop - scrolled) / HOUR_PX) * (60 / STEP_MIN)) * STEP_MIN : 0
      let moved = Math.round(dx / column)
      if (mode === 'end') {
        change = { start: item.start, end: resizeItem(item, moved, minutes) }
      } else {
        // An item already on screen stays on screen.
        if (at >= 0) moved = Math.min(Math.max(moved, -at), days.length - 1 - at)
        change = moveItem(item, moved, minutes)
        const top = grid.getBoundingClientRect().top
        if (!isBar(item) && !timed && m.clientY > top) {
          // Dropping an "any time" item on the grid gives it that time.
          const dropped = ((m.clientY - top + grid.scrollTop) / HOUR_PX) * 60
          const time = toTime(Math.min(1440 - STEP_MIN, Math.floor(dropped / STEP_MIN) * STEP_MIN))
          change = changeStart({ ...change, type: item.type }, { ...change.start, time })
        }
      }
      setPreview({ id: item.id, change })
    }
    const finish = (save: boolean) => {
      removeEventListener('pointermove', onMove)
      removeEventListener('pointerup', onUp)
      removeEventListener('pointercancel', onCancel)
      stop.current = undefined
      if (change) {
        dragged.current = true
        setTimeout(() => (dragged.current = false))
        const { start, end } = change
        const same = JSON.stringify([start, end]) === JSON.stringify([item.start, item.end])
        if (save && !same) plan.updateItem(item.id, mode === 'end' ? { end } : { start, end })
      }
      // The saved change arrives a moment later, so the preview stays until then.
      setTimeout(() => setPreview(undefined), 60)
    }
    const onUp = () => finish(true)
    const onCancel = () => finish(false)
    addEventListener('pointermove', onMove)
    addEventListener('pointerup', onUp)
    addEventListener('pointercancel', onCancel)
    stop.current = onCancel
  }

  const shown = preview ? plan.items.map((i) => (i.id === preview.id ? { ...i, ...preview.change } : i)) : plan.items
  return { shown, start, ignoreClick: () => dragged.current }
}
