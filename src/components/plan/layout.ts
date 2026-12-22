import type { ReactNode, RefObject } from 'react'
import type { Assistant } from '../../hooks/useAssistant'
import type { PlaceFinder } from '../../hooks/usePlaceFinder'
import type { Shared } from '../../hooks/useShared'
import type { Planner } from '../../hooks/usePlanner'

/** Pixels of the map covered by other things: the search bar, the phone's sheet, its status area. */
export interface MapPadding {
  top: number
  bottom: number
  right: number
}

export interface LayoutProps {
  plan: Planner
  map: (padding: MapPadding) => ReactNode
  finder: PlaceFinder
  shared: Shared
  assistant: Assistant
  searchInput: RefObject<HTMLInputElement | null>
}
