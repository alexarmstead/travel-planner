import { useRef, useState } from 'react'
import { costs as costStore } from '../data/records'
import type { Trip } from '../data/trips'
import { blankCost, withPayment } from '../lib/costs'
import type { Cost, CostFields, Item, Payment } from '../lib/types'
import type { Deletion } from './useDelayedDelete'

/** What the price and payment fields work on: a saved cost, or a draft. */
export interface CostEditor {
  cost: CostFields
  draft: boolean
  save: (changes: Partial<CostFields>) => void
  /** Null removes the payment. */
  savePayment: (id: string, changes: Partial<Payment> | null) => void
}

interface Options {
  trip: Trip
  costs: Cost[]
  onError: (error: unknown) => void
  onRemove: (deletion: Deletion) => void
}

export function useCosts({ trip, costs, onError, onRemove }: Options) {
  const people = trip.travelerNames.length || trip.memberEmails.length || 1
  const blank = (more?: Partial<CostFields>) => blankCost(people, more)

  /** Prices made here whose record may not have come back yet, so the next change must not start over. */
  const made = useRef(new Set<string>())

  const editorFor = (cost: Cost): CostEditor => ({
    cost,
    draft: false,
    save: (changes) => void costStore.update(trip.id, cost.id, changes).catch(onError),
    savePayment: (id, changes) => void costStore.updateEntry(trip.id, cost.id, `payments.${id}`, changes).catch(onError),
  })

  return {
    blank,
    editorFor,
    /** A plan's price. It is created on the first change, under the plan's own id so two people make only one. */
    editorForItem: (item: Item): CostEditor => {
      const saved = costs.find((c) => c.itemId === item.id)
      if (saved) return editorFor(saved)
      const cost = blank({ itemId: item.id, status: item.status })
      const later = editorFor({ ...cost, id: item.id })
      const create = (fields: CostFields) => {
        made.current.add(item.id)
        costStore.put(trip.id, item.id, fields).catch((error) => {
          made.current.delete(item.id)
          onError(error)
        })
      }
      return {
        cost,
        draft: false,
        save: (changes) => (made.current.has(item.id) ? later.save(changes) : create({ ...cost, ...changes })),
        savePayment: (id, changes) =>
          made.current.has(item.id) ? later.savePayment(id, changes) : create(withPayment(cost, id, changes)),
      }
    },
    add: (fields: CostFields) => void costStore.add(trip.id, fields).saved.catch(onError),
    addForItem: (itemId: string, fields: CostFields) => void costStore.put(trip.id, itemId, { ...fields, itemId }).catch(onError),
    remove: (cost: Cost) => onRemove({ id: cost.id, label: cost.label || 'cost', commit: () => costStore.remove(trip.id, cost.id) }),
  }
}

/** A cost that is not saved yet. `latest` also has changes made since the last render. */
export function useDraftCost(start: CostFields) {
  const [cost] = useState({ now: start })
  const [, redraw] = useState(0)
  const set = (next: CostFields) => {
    cost.now = next
    redraw((n) => n + 1)
  }
  const editor: CostEditor = {
    cost: cost.now,
    draft: true,
    save: (changes) => set({ ...cost.now, ...changes }),
    savePayment: (id, changes) => set(withPayment(cost.now, id, changes)),
  }
  return { editor, latest: () => cost.now }
}
