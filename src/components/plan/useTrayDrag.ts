import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react'
import type { Planner } from '../../hooks/usePlanner'
import { toTime } from '../../lib/times'
import { HOUR_PX } from './useGridDrag'

const HOLD_MS = 280
const TARGETS = '[data-slots],[data-drop-day],[data-day]'

/** What a drop does with the day it landed on, and the time when it landed on the clock. */
export type Drop = (day: string, time: string) => void

/**
 * Drags something onto a day: any day in the strip, a day of the agenda or of the whole trip, or a time in the grid.
 * A saved place lands as a new plan, and a plan moves. A mouse drags at once. A finger must rest first, so that
 * swiping still scrolls.
 */
export function useTrayDrag<Box extends HTMLElement = HTMLDivElement>(plan: Planner) {
  const box = useRef<Box>(null)
  const dragging = useRef(false)
  const justDragged = useRef(false)
  const latest = useRef(plan)
  latest.current = plan

  // Once a drag is under way the page must not scroll with the finger.
  useEffect(() => {
    const row = box.current
    const hold = (e: TouchEvent) => dragging.current && e.cancelable && e.preventDefault()
    row?.addEventListener('touchmove', hold, { passive: false })
    return () => row?.removeEventListener('touchmove', hold)
  })

  const start = (e: ReactPointerEvent, label: string, drop: Drop) => {
    const touch = e.pointerType !== 'mouse'
    if (latest.current.offline || (!touch && e.button !== 0)) return
    const from = { x: e.clientX, y: e.clientY }
    let at = from
    let ghost: HTMLElement | undefined
    let over: Element | undefined
    let scroller = 0

    const target = () => document.elementFromPoint(at.x, at.y)?.closest(TARGETS) ?? undefined
    const paint = () => {
      if (!ghost) return
      ghost.style.translate = `${at.x}px ${at.y}px`
      const next = target()
      if (next === over) return
      over?.removeAttribute('data-drop-over')
      next?.setAttribute('data-drop-over', '')
      over = next
    }
    const scrollAtEdges = () => {
      const pane = document.elementFromPoint(at.x, at.y)?.closest('.overflow-y-auto')
      if (!pane) return
      const { top, bottom } = pane.getBoundingClientRect()
      if (at.y < top + 48) pane.scrollTop -= 8
      else if (at.y > bottom - 48) pane.scrollTop += 8
      paint()
    }
    const begin = () => {
      dragging.current = true
      ghost = document.body.appendChild(document.createElement('div'))
      ghost.className = 'drag-ghost'
      ghost.textContent = label
      latest.current.setDragging(true)
      scroller = window.setInterval(scrollAtEdges, 16)
      paint()
    }
    const timer = touch ? window.setTimeout(begin, HOLD_MS) : 0

    const onMove = (m: PointerEvent) => {
      at = { x: m.clientX, y: m.clientY }
      const far = Math.hypot(at.x - from.x, at.y - from.y)
      // A finger that moves before the hold is over is scrolling the row.
      if (!dragging.current && touch && far > 8) return end(false)
      if (!dragging.current && !touch && far > 5) begin()
      paint()
    }
    const end = (landed: boolean) => {
      clearTimeout(timer)
      clearInterval(scroller)
      removeEventListener('pointermove', onMove)
      removeEventListener('pointerup', onUp)
      removeEventListener('pointercancel', onCancel)
      const on = landed && dragging.current ? target() : undefined
      ghost?.remove()
      over?.removeAttribute('data-drop-over')
      if (!dragging.current) return
      dragging.current = false
      justDragged.current = true
      setTimeout(() => (justDragged.current = false), 50)
      latest.current.setDragging(false)
      if (!on) return
      const slots = on.getAttribute('data-slots')
      const minutes = ((at.y - on.getBoundingClientRect().top) / HOUR_PX) * 60
      const time = slots ? toTime(Math.min(1410, Math.max(0, Math.floor(minutes / 30) * 30))) : ''
      drop(slots ?? on.getAttribute('data-drop-day') ?? on.getAttribute('data-day')!, time)
    }
    const onUp = () => end(true)
    const onCancel = () => end(false)
    addEventListener('pointermove', onMove)
    addEventListener('pointerup', onUp)
    addEventListener('pointercancel', onCancel)
  }

  return { box, start, ignoreClick: () => justDragged.current }
}
