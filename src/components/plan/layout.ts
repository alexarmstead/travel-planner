import type { ReactNode, RefObject } from 'react'
import type { Planner } from '../../hooks/usePlanner'
import type { LatLng } from '../../lib/types'

export interface LayoutProps {
  plan: Planner
  map: (padding: { top: number; bottom: number }) => ReactNode
  near: () => LatLng | undefined
  searchInput: RefObject<HTMLInputElement | null>
}
