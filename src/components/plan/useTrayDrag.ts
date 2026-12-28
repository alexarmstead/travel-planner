import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react'
import type { Planner } from '../../hooks/usePlanner'
import { formatTime, toMinutes, toTime } from '../../lib/times'
import { HOUR_PX } from './useGridDrag'

const HOLD_MS = 280
const STEP_MIN = 15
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

  /** `minutes` is how long it will take, for the outline of where it lands. `now` is for something that never scrolls: a finger lifts it at once. */
  const start = (e: ReactPointerEvent, label: string, drop: Drop, { minutes = 30, now = false } = {}) => {
    const touch = e.pointerType !== 'mouse'
    if (latest.current.offline || (!touch && e.button !== 0)) return
    const from = { x: e.clientX, y: e.clientY }
    let at = from
    let ghost: HTMLElement | undefined
    let over: Element | undefined
    let mark: HTMLElement | undefined
    let scroller = 0

    const target = () => document.elementFromPoint(at.x, at.y)?.closest(TARGETS) ?? undefined
    /** The quarter of an hour under the finger, and late enough to be seen at the end of the day. */
    const timeAt = (slots: Element) => {
      const at15 = Math.floor((((at.y - slots.getBoundingClientRect().top) / HOUR_PX) * 60) / STEP_MIN) * STEP_MIN
      return toTime(Math.min(1410, Math.max(0, at15)))
    }
    /** Outlines the stretch of the day it would take. */
    const showMark = (slots: Element | undefined, time: string) => {
      if (!slots) return void mark?.remove()
      mark ??= Object.assign(document.createElement('div'), { className: 'drop-mark' })
      const from = toMinutes(time)
      mark.style.top = `${(from / 60) * HOUR_PX}px`
      mark.style.height = `${(Math.min(minutes, 1440 - from) / 60) * HOUR_PX}px`
      if (mark.parentElement !== slots) slots.append(mark)
    }
    const paint = () => {
      if (!ghost) return
      ghost.style.translate = `${at.x}px ${at.y}px`
      const next = target()
      const time = next?.hasAttribute('data-slots') ? timeAt(next) : ''
      const text = time ? `${label} · ${formatTime(time)}` : label
      if (ghost.textContent !== text) ghost.textContent = text
      showMark(time ? next : undefined, time)
      if (next === over) return
      over?.removeAttribute('data-drop-over')
      next?.setAttribute('data-drop-over', '')
      over = next
    }
    const scrollAtEdges = () => {
      const pane = document.elementFromPoint(at.x, at.y)?.closest('.overflow-y-auto')
      if (!pane) return
      const { top, bottom, height } = pane.getBoundingClientRect()
      const edge = Math.min(48, height / 6)
      if (at.y < top + edge) pane.scrollTop -= 8
      else if (at.y > bottom - edge) pane.scrollTop += 8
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
    const waits = touch && !now
    const timer = waits ? window.setTimeout(begin, HOLD_MS) : 0

    const onMove = (m: PointerEvent) => {
      at = { x: m.clientX, y: m.clientY }
      const far = Math.hypot(at.x - from.x, at.y - from.y)
      // A finger that moves before the hold is over is scrolling the row.
      if (!dragging.current && waits && far > 8) return end(false)
      if (!dragging.current && !waits && far > 5) begin()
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
      mark?.remove()
      over?.removeAttribute('data-drop-over')
      if (!dragging.current) return
      dragging.current = false
      justDragged.current = true
      setTimeout(() => (justDragged.current = false), 50)
      latest.current.setDragging(false)
      if (!on) return
      const slots = on.getAttribute('data-slots')
      const time = slots ? timeAt(on) : ''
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
