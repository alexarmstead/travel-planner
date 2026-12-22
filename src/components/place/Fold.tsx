import type { ReactNode } from 'react'
import { Icon } from '../Icons'

/** A section that stays closed until it is wanted. */
export function Fold({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="fold">
      <summary className="font-medium">
        {title}
        <Icon name="chevron" className="size-4" />
      </summary>
      <div className="pb-5">{children}</div>
    </details>
  )
}
