import { useRef, useState, type PointerEvent, type ReactNode } from 'react'

const START_PX = 10
const DONE_PX = 96

/**
 * A row that is swiped left to do one thing, named behind it as it slides. Let go short of the mark and it slides back.
 * Scrolling up and down still works: only a mostly sideways move takes hold of the row.
 */
export function SwipeRow({ label, disabled, onSwipe, children, ...rest }: { label: string; disabled?: boolean; onSwipe: () => void; children: ReactNode; className?: string; 'data-selected'?: true }) {
  const [dx, setDx] = useState(0)
  const from = useRef<{ x: number; y: number; held: boolean }>(undefined)
  const swiped = useRef(false)

  const move = (e: PointerEvent<HTMLLIElement>) => {
    const start = from.current
    if (!start) return
    const [x, y] = [e.clientX - start.x, e.clientY - start.y]
    if (!start.held) {
      if (Math.abs(y) > START_PX && Math.abs(y) > Math.abs(x)) return void (from.current = undefined)
      if (x > -START_PX || Math.abs(x) < Math.abs(y) * 1.5) return
      start.held = true
      e.currentTarget.setPointerCapture(e.pointerId)
    }
    setDx(Math.min(0, x))
  }
  const end = (done: boolean) => {
    const held = from.current?.held
    from.current = undefined
    if (!held) return
    // The click that ends a swipe must not open the place.
    swiped.current = true
    setTimeout(() => (swiped.current = false), 50)
    if (done && dx <= -DONE_PX) onSwipe()
    setDx(0)
  }
  return (
    <li
      {...rest}
      className={`relative touch-pan-y overflow-hidden ${rest.className ?? ''}`}
      onPointerDown={(e) => !disabled && (e.pointerType !== 'mouse' || e.button === 0) && (from.current = { x: e.clientX, y: e.clientY, held: false })}
      onPointerMove={move}
      onPointerUp={() => end(true)}
      onPointerCancel={() => end(false)}
      onClickCapture={(e) => swiped.current && (e.stopPropagation(), e.preventDefault())}
    >
      {dx < 0 && (
        <span aria-hidden className={`absolute inset-y-0 right-0 flex items-center justify-end px-4 text-sm font-medium ${dx <= -DONE_PX ? 'bg-accent text-ground' : 'bg-line text-muted'}`} style={{ width: -dx }}>
          <span className="truncate">{label}</span>
        </span>
      )}
      <div className={`flex items-center bg-surface ${dx ? '' : 'transition-transform'}`} style={{ transform: dx ? `translateX(${dx}px)` : undefined }}>
        {children}
      </div>
    </li>
  )
}
