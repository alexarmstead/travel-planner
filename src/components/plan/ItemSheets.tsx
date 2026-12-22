import { useRef, useState } from 'react'
import { useDraftCost } from '../../hooks/useCosts'
import type { Planner } from '../../hooks/usePlanner'
import { itemsOnDay } from '../../lib/items'
import type { Item, ItemFields } from '../../lib/types'
import { finishTyping } from '../Fields'
import { Sheet } from '../Sheet'
import { ItemForm } from './ItemForm'
import { PriceFields } from './PriceFields'

export function EditItem({ plan, item, onClose }: { plan: Planner; item: Item; onClose: () => void }) {
  const dayItems = itemsOnDay(plan.allItems, item.start.date)
  const at = dayItems.findIndex((i) => i.id === item.id)
  const movable = !item.start.time && item.type !== 'stay'
  const canMove = (step: number) => movable && dayItems[at + step] && dayItems[at + step].type !== 'stay'
  return (
    <Sheet title={plan.titleOf(item)} closeLabel="Done" onClose={onClose}>
      <ItemForm plan={plan} item={item} save={(changes) => plan.updateItem(item.id, changes)}>
        <PriceFields editor={plan.pricing.editorForItem(item)} offline={plan.offline} />
      </ItemForm>
      <div className="mt-4 -ml-4 flex flex-wrap">
        {canMove(-1) && <button className="btn btn-quiet" disabled={plan.offline} onClick={() => plan.move(item, -1)}>Earlier in the day</button>}
        {canMove(1) && <button className="btn btn-quiet" disabled={plan.offline} onClick={() => plan.move(item, 1)}>Later in the day</button>}
      </div>
      <button
        className="btn -ml-4 text-danger"
        disabled={plan.offline}
        onClick={() => {
          onClose()
          plan.removeItem(item)
        }}
      >
        Delete
      </button>
    </Sheet>
  )
}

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
