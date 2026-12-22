import { useEffect, useRef } from 'react'
import type { Selection } from '../../hooks/usePlanner'

/** Brings the highlighted row into view when it was picked on the map or has just been added. */
export function useScrollToSelected(selection: Selection | undefined) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!selection) return
    // The phone's sheet may still be growing, so the target is centered once it has settled.
    const timer = setTimeout(() => {
      const row = box.current?.querySelector('[data-selected]')
      if (!row || !box.current) return
      const [a, b] = [row.getBoundingClientRect(), box.current.getBoundingClientRect()]
      if (a.top < b.top + 44 || a.bottom > b.bottom) row.scrollIntoView({ block: 'center', behavior: 'smooth' })
    }, 260)
    return () => clearTimeout(timer)
  }, [selection])
  return box
}
