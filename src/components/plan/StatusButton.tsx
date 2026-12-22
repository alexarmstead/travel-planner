import type { Status } from '../../lib/types'
import { LockIcon } from '../Icons'

export function StatusButton({ status, offline, onChange }: { status: Status; offline: boolean; onChange: (status: Status) => void }) {
  const locked = status === 'locked'
  return (
    <button
      type="button"
      className={`btn gap-2 border-[1.5px] px-2 ${locked ? 'border-accent bg-accent text-on-accent' : 'border-dashed border-muted'}`}
      aria-pressed={locked}
      disabled={offline}
      onClick={() => onChange(locked ? 'tentative' : 'locked')}
    >
      <LockIcon locked={locked} />
      {locked ? 'Locked in' : 'Tentative'}
    </button>
  )
}
