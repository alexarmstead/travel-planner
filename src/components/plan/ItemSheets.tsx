import { useRef, useState } from 'react'
import { useDraftCost } from '../../hooks/useCosts'
import type { Planner } from '../../hooks/usePlanner'
import type { ItemFields } from '../../lib/types'
import { finishTyping } from '../Fields'
import { Sheet } from '../Sheet'
import { ItemForm } from './ItemForm'
import { PriceFields } from './PriceFields'

export { PlanPage as EditItem } from '../place/PlanPage'

export function NewItem({ plan, start, onAdd, onClose }: { plan: Planner; start: ItemFields; onAdd?: () => void; onClose: () => void }) {
  const [draft, setDraft] = useState(start)
  const latest = useRef(draft)
  const price = useDraftCost(plan.pricing.blank())
  const save = (changes: Partial<ItemFields>) => {
    latest.current = { ...latest.current, ...changes }
    setDraft(latest.current)
  }
  return (
    <Sheet title="New plan" closeLabel="Cancel" onClose={onClose}>
      <ItemForm plan={plan} item={draft} save={save}>
        <PriceFields editor={price.editor} offline={plan.offline} />
      </ItemForm>
      <button
        className="btn btn-primary mt-4 w-full"
        disabled={plan.offline}
        onClick={() => {
          finishTyping()
          const cost = price.latest()
          const priced = cost.amount !== null || Object.keys(cost.payments).length > 0
          plan.addItem(latest.current, priced ? cost : undefined)
          onAdd?.()
          onClose()
        }}
      >
        Add
      </button>
    </Sheet>
  )
}
