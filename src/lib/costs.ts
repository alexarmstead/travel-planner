import type { Cost, CostFields, Item, ItemType, Payment, Status, StatusFilter } from './types'

export interface Sum {
  total: number
  /** One person's share. May hold part of a cent; round it only to show it. */
  each: number
}

export function costSum({ amount, basis, people }: Pick<CostFields, 'amount' | 'basis' | 'people'>): Sum {
  const heads = Math.max(1, people)
  if (amount === null) return { total: 0, each: 0 }
  return basis === 'perPerson' ? { total: amount * heads, each: amount } : { total: amount, each: amount / heads }
}

export const addUp = (costs: CostFields[]): Sum =>
  costs.map(costSum).reduce((a, b) => ({ total: a.total + b.total, each: a.each + b.each }), { total: 0, each: 0 })

export const paidOn = ({ payments }: CostFields) =>
  Object.values(payments).reduce((sum, p) => sum + (p.paidDate ? (p.amount ?? 0) : 0), 0)

/** What is left to pay. A cost with no price yet has no balance. */
export const balanceOf = (cost: CostFields) => (cost.amount === null ? 0 : costSum(cost).total - paidOn(cost))

/** A linked cost follows its plan. One whose plan is gone stands on its own. */
/** Paid in full, partly paid (a deposit), or not at all. A plan with no price has nothing to pay. */
export function paidState(cost: CostFields | undefined): 'paid' | 'part' | undefined {
  if (!cost || !cost.amount) return undefined
  const paid = paidOn(cost)
  return paid <= 0 ? undefined : balanceOf(cost) <= 0 ? 'paid' : 'part'
}

export const costStatus = (cost: Cost, items: Map<string, Item>): Status => items.get(cost.itemId)?.status ?? cost.status

export const costsWith = (costs: Cost[], items: Map<string, Item>, filter: StatusFilter) =>
  costs.filter((c) => filter === 'all' || costStatus(c, items) === filter)

export type CostGroup = Exclude<ItemType, 'note'> | 'other'
export const groupNames: Record<CostGroup, string> = {
  flight: 'Flights', stay: 'Hotels', transfer: 'Transfers', activity: 'Activities', winery: 'Wineries', food: 'Restaurants', cocktails: 'Cocktails', other: 'Other',
}

/** Priced costs by type, in date order inside each. */
export function groupCosts(costs: Cost[], items: Map<string, Item>): { group: CostGroup; costs: Cost[] }[] {
  const groupOf = (cost: Cost): CostGroup => {
    const type = items.get(cost.itemId)?.type
    return !type || type === 'note' ? 'other' : type
  }
  const date = (cost: Cost) => items.get(cost.itemId)?.start.date ?? ''
  const priced = costs.filter((c) => c.amount !== null || !items.has(c.itemId))
  return (Object.keys(groupNames) as CostGroup[])
    .map((group) => ({ group, costs: priced.filter((c) => groupOf(c) === group) }))
    .filter(({ costs }) => costs.length > 0)
    .map(({ group, costs }) => ({ group, costs: costs.sort((a, b) => date(a).localeCompare(date(b)) || a.label.localeCompare(b.label)) }))
}

/** Plans with no price, in date order. Notes never need one. */
export function priceMissing(items: Item[], costs: Cost[]): Item[] {
  const priced = new Set(costs.filter((c) => c.amount !== null).map((c) => c.itemId))
  return items
    .filter((i) => i.type !== 'note' && !priced.has(i.id))
    .sort((a, b) => a.start.date.localeCompare(b.start.date) || a.sortOrder - b.sortOrder)
}

export interface ListedPayment extends Payment {
  id: string
  cost: Cost
}

export const isOverdue = ({ dueDate, paidDate }: Payment, today: string) => !paidDate && dueDate !== '' && dueDate < today

/** Unpaid ones by due date, those with no date after them, then what is already paid. */
export function listPayments(costs: Cost[]): ListedPayment[] {
  const order = (p: Payment) => (p.paidDate ? `2${p.paidDate}` : p.dueDate ? `0${p.dueDate}` : '1')
  return costs
    .flatMap((cost) => Object.entries(cost.payments).map(([id, p]) => ({ ...p, id, cost })))
    .sort((a, b) => order(a).localeCompare(order(b)) || a.id.localeCompare(b.id))
}

/** The payments of one cost, in the order they were added. */
export const paymentsOf = ({ payments }: CostFields) => Object.entries(payments).sort(([a], [b]) => a.localeCompare(b))

export const blankCost = (people: number, more: Partial<CostFields> = {}): CostFields => ({
  label: '', itemId: '', amount: null, basis: 'total', people, status: 'tentative', payments: {}, ...more,
})

export const blankPayment = (label: string): Payment => ({ label, amount: null, dueDate: '', paidDate: '' })

/** Later payments get later ids, so they keep their order on every device. */
export const paymentId = (now = Date.now()) => `p${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`

/** Changes one payment in a draft, or takes it out with null. */
export function withPayment<T extends CostFields>(cost: T, id: string, changes: Partial<Payment> | null): T {
  const { [id]: before, ...others } = cost.payments
  return { ...cost, payments: changes ? { ...others, [id]: { ...(before ?? blankPayment('')), ...changes } } : others }
}
