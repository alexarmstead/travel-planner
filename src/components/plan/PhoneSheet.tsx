import { useEffect, useRef, type PointerEvent, type ReactNode } from 'react'

export type Snap = 0 | 1 | 2

interface Props {
  heights: [number, number, number]
  snap: Snap
  /** Width of the status area beside the screen's right edge, which only the full height reaches. */
  inset: number
  onSnap: (snap: Snap) => void
  header: ReactNode
  children: ReactNode
  /** The whole screen, with nothing to drag: the plan by itself, the map out of sight behind it. */
  full?: boolean
}

const TAP_PX = 6
const FLICK_PX_PER_MS = 0.4

/** The phone's plan panel. It rests at three heights and follows a finger on its header. */
export function PhoneSheet({ heights, snap, inset, onSnap, header, children, full }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const drag = useRef<{ y: number; height: number; time: number; moved: boolean }>(undefined)
  const height = heights[snap]
  // With one height there is nothing to drag, so no handle.
  const still = full || heights[0] === heights[2]
  useEffect(() => {
    if (box.current) box.current.style.height = `${height}px`
  }, [height])

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if (still || (e.target as Element).closest('button:not([data-handle]), a, select')) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { y: e.clientY, height: box.current!.offsetHeight, time: e.timeStamp, moved: false }
  }
  const onMove = (e: PointerEvent) => {
    if (!drag.current) return
    const { y, height } = drag.current
    if (Math.abs(e.clientY - y) > TAP_PX) drag.current.moved = true
    if (!drag.current.moved) return
    box.current!.style.transition = 'none'
    box.current!.style.height = `${Math.min(heights[2], Math.max(heights[0], height + y - e.clientY))}px`
  }
  const onUp = (e: PointerEvent) => {
    const start = drag.current
    drag.current = undefined
    if (!start) return
    box.current!.style.transition = ''
    const speed = (start.y - e.clientY) / Math.max(1, e.timeStamp - start.time)
    const at = box.current!.offsetHeight
    let next = heights.reduce((best, h, i) => (Math.abs(h - at) < Math.abs(heights[best] - at) ? i : best), 0)
    if (!start.moved) next = snap === 2 ? 0 : snap + 1
    else if (Math.abs(speed) > FLICK_PX_PER_MS && next === snap) next = Math.min(2, Math.max(0, snap + Math.sign(speed)))
    box.current!.style.height = `${heights[next]}px`
    onSnap(next as Snap)
  }

  // Clipped, not hidden: bringing a row into view must never scroll the panel's own header away.
  return (
    <div ref={box} className={`phone-sheet absolute inset-x-0 bottom-0 z-10 flex flex-col overflow-clip bg-ground ${full ? 'pt-[calc(var(--safe-top)+0.5rem)]' : 'rounded-t-2xl shadow-[0_-2px_12px_rgb(0_0_0/0.18)]'}`} style={{ paddingRight: snap === 2 ? inset : 0 }}>
      <div className={`shrink-0 ${still ? '' : 'touch-none'}`} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
        {still ? !full && <span className="block h-2.5" /> : <button
          data-handle
          className="grid h-5 w-full place-items-center"
          aria-label={snap === 2 ? 'Show the map' : 'Show more of the plan'}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' && e.key !== ' ') return
            e.preventDefault()
            onSnap(snap === 2 ? 0 : ((snap + 1) as Snap))
          }}
        >
          <span className="h-1 w-10 rounded-full bg-muted/50" />
        </button>}
        {header}
      </div>
      {children}
    </div>
  )
}
