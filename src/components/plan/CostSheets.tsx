import { useDraftCost } from '../../hooks/useCosts'
import type { CostEditor } from '../../hooks/useCosts'
import type { Planner } from '../../hooks/usePlanner'
import type { Cost } from '../../lib/types'
import { finishTyping, TextField } from '../Fields'
import { Sheet } from '../Sheet'
import { PriceFields } from './PriceFields'
import { StatusButton } from './StatusButton'

/** A cost that belongs to no single plan, such as an agency's package. */
function CostForm({ editor, offline }: { editor: CostEditor; offline: boolean }) {
  const { cost, save } = editor
  return (
    <div className="space-y-4">
      <TextField label="Name" value={cost.label} disabled={offline} onSave={(label) => save({ label })} />
      <StatusButton status={cost.status} offline={offline} onChange={(status) => save({ status })} />
      <PriceFields editor={editor} offline={offline} />
    </div>
  )
}

export function EditCost({ plan, cost, onClose }: { plan: Planner; cost: Cost; onClose: () => void }) {
  return (
    <Sheet title={cost.label || 'Cost'} closeLabel="Done" onClose={onClose}>
      <CostForm editor={plan.pricing.editorFor(cost)} offline={plan.offline} />
      <button
        className="btn mt-4 -ml-4 text-danger"
        disabled={plan.offline}
        onClick={() => {
          onClose()
          plan.pricing.remove(cost)
        }}
      >
        Delete cost
      </button>
    </Sheet>
  )
}

export function NewCost({ plan, onClose }: { plan: Planner; onClose: () => void }) {
  const { editor, latest } = useDraftCost(plan.pricing.blank())
  return (
    <Sheet title="New cost" closeLabel="Cancel" onClose={onClose}>
      <CostForm editor={editor} offline={plan.offline} />
      <button
        className="btn btn-primary mt-4 w-full"
        disabled={plan.offline}
        onClick={() => {
          finishTyping()
          plan.pricing.add(latest())
          onClose()
        }}
      >
        Add
      </button>
    </Sheet>
  )
}
