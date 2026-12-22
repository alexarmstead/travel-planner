import type { ReactNode, RefObject } from 'react'
import type { Planner } from '../../hooks/usePlanner'
import type { Near } from '../../lib/near'

/** Pixels of the map covered by other things: the search bar, the phone's sheet, its status area. */
export interface MapPadding {
  top: number
  bottom: number
  right: number
}

export interface LayoutProps {
  plan: Planner
  map: (padding: MapPadding) => ReactNode
  near: () => Near | undefined
  searchInput: RefObject<HTMLInputElement | null>
}
