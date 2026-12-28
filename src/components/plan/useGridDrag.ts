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

const HOLD_MS = 280
const EDGE_PX = 44

/**
 * Dragging in the time grid. A mouse drags at once. A finger must rest on a plan first, so that swiping still
 * scrolls the day; once it has lifted the plan, the grid stays still under it and scrolls only at its edges.
 */
export function useGridDrag(plan: Planner, days: string[], scroller: RefObject<HTMLDivElement | null>) {
  const [preview, setPreview] = useState<{ id: string; change: Change }>()
  const [lifted, setLifted] = useState<string>()
  const dragged = useRef(false)
  const holding = useRef(false)
  const stop = useRef<() => void>(undefined)
  useEffect(() => () => stop.current?.(), [])
  // The whole calendar, so that a bar along the top can be held as well.
  useEffect(() => {
    const area = scroller.current?.parentElement
    const hold = (e: TouchEvent) => holding.current && e.cancelable && e.preventDefault()
    area?.addEventListener('touchmove', hold, { passive: false })
    return () => area?.removeEventListener('touchmove', hold)
  }, [scroller])

  const start = (e: ReactPointerEvent, item: Item, mode: DragMode) => {
    const touch = e.pointerType !== 'mouse'
    if (plan.offline || (!touch && e.button !== 0) || !scroller.current) return
    const grid = scroller.current
    let scrolled = grid.scrollTop
    const column = (grid.clientWidth - LABEL_PX) / days.length
    let from = { x: e.clientX, y: e.clientY }
    let at = from
    let active = !touch
    let edges = 0
    const index = days.indexOf(item.start.date)
    let change: Change | undefined

    const apply = () => {
      const [dx, dy] = [at.x - from.x, at.y - from.y]
      if (!change && !touch && Math.hypot(dx, dy) < THRESHOLD_PX) return
      const timed = !isBar(item) && item.start.time !== ''
      const minutes = timed ? Math.round(((dy + grid.scrollTop - scrolled) / HOUR_PX) * (60 / STEP_MIN)) * STEP_MIN : 0
      let moved = Math.round(dx / column)
      if (mode === 'end') {
        change = { start: item.start, end: resizeItem(item, moved, minutes) }
      } else {
        // An item already on screen stays on screen.
        if (index >= 0) moved = Math.min(Math.max(moved, -index), days.length - 1 - index)
        change = moveItem(item, moved, minutes)
        const top = grid.getBoundingClientRect().top
        if (!isBar(item) && !timed && at.y > top) {
          // Dropping an "any time" item on the grid gives it that time.
          const dropped = ((at.y - top + grid.scrollTop) / HOUR_PX) * 60
          const time = toTime(Math.min(1440 - STEP_MIN, Math.floor(dropped / STEP_MIN) * STEP_MIN))
          change = changeStart({ ...change, type: item.type }, { ...change.start, time })
        }
      }
      setPreview({ id: item.id, change })
    }
    const scrollAtEdges = () => {
      // Nothing scrolls until the finger has gone somewhere: a plan may already lie at the edge.
      if (Math.hypot(at.x - from.x, at.y - from.y) < 8) return
      const { top, bottom, height } = grid.getBoundingClientRect()
      const edge = Math.min(EDGE_PX, height / 6)
      const before = grid.scrollTop
      if (at.y < top + edge) grid.scrollTop -= 8
      else if (at.y > bottom - edge) grid.scrollTop += 8
      if (grid.scrollTop !== before) apply()
    }
    const lift = () => {
      active = true
      holding.current = true
      from = at
      scrolled = grid.scrollTop
      setLifted(item.id)
      edges = window.setInterval(scrollAtEdges, 16)
    }
    // The edge of a plan just added has a handle of its own, so a finger there means to pull it.
    if (touch && mode === 'end') lift()
    const timer = touch && !active ? window.setTimeout(lift, HOLD_MS) : 0

    const onMove = (m: PointerEvent) => {
      at = { x: m.clientX, y: m.clientY }
      // A finger that moves before the hold is over is scrolling.
      if (!active) return void (Math.hypot(at.x - from.x, at.y - from.y) > 8 && finish(false))
      apply()
    }
    const finish = (save: boolean) => {
      clearTimeout(timer)
      clearInterval(edges)
      removeEventListener('pointermove', onMove)
      removeEventListener('pointerup', onUp)
      removeEventListener('pointercancel', onCancel)
      stop.current = undefined
      const wasHeld = holding.current
      holding.current = false
      setLifted(undefined)
      if (change || wasHeld) {
        // The tap that ends a hold must not open the plan.
        dragged.current = true
        setTimeout(() => (dragged.current = false), 50)
      }
      if (change) {
        const { start, end } = change
        const same = JSON.stringify([start, end]) === JSON.stringify([item.start, item.end])
        if (save && !same) {
          void plan.updateItem(item.id, mode === 'end' ? { end } : { start, end })
          if (mode === 'move') plan.onDone(`${plan.titleOf(item)} moved`, () => plan.moveBack(item.id, { start: item.start, end: item.end }, start))
        }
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
  return { shown, start, lifted: lifted ?? preview?.id, ignoreClick: () => dragged.current }
}
