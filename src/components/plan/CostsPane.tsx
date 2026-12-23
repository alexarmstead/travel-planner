import type { ReactNode } from 'react'
import type { Planner } from '../../hooks/usePlanner'
import { addUp, balanceOf, costStatus, costsWith, costSum, groupCosts, groupNames, isOverdue, listPayments, paidOn, priceMissing } from '../../lib/costs'
import { daysBetween, formatDay, formatRange } from '../../lib/dates'
import { formatMoney } from '../../lib/money'
import type { Cost } from '../../lib/types'
import { LockIcon } from '../Icons'
import { useToBook } from './ToBookSheet'
import { ShowChoice } from './Toolbar'

const sumOf = (costs: Cost[], value: (cost: Cost) => number) => costs.reduce((sum, cost) => sum + value(cost), 0)

export function CostsPane({ plan }: { plan: Planner }) {
  const { costs, itemMap, status, today } = plan
  const toBook = useToBook(plan)
  if (!plan.costsLoaded) return null
  if (plan.unknown && plan.offline) return <p className="px-4 py-6 text-muted">Connect to the internet to load this trip’s costs.</p>
  const shown = costsWith(costs, itemMap, status)
  const payments = listPayments(shown)
  const nights = daysBetween(plan.trip.startDate, plan.trip.endDate)
  const missing = priceMissing(plan.items, costs)
  const nameOf = (cost: Cost) => {
    const item = itemMap.get(cost.itemId)
    return item ? plan.titleOf(item) : cost.label || 'Cost'
  }
  const open = (cost: Cost) => {
    const item = itemMap.get(cost.itemId)
    if (item) plan.openItem(item)
    else plan.setSheet({ kind: 'cost', id: cost.id })
  }
  return (
    <div className="@container min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-6">
      <dl className="divide-line py-2 @min-[20rem]:grid @min-[20rem]:grid-cols-3 @min-[20rem]:divide-x" aria-label="Totals">
        <Figure label="Locked in" costs={costsWith(costs, itemMap, 'locked')} />
        <Figure label="Tentative" costs={costsWith(costs, itemMap, 'tentative')} />
        <Figure label="Combined" costs={costs} />
      </dl>
      <div className="flex flex-wrap items-center gap-2 pb-2">
        <ShowChoice plan={plan} />
        {toBook.length > 0 && <button className="chip ml-auto pl-3.5 font-medium text-accent" onClick={() => plan.setSheet({ kind: 'toBook' })}>{toBook.length} to book</button>}
      </div>
      <dl className="grid grid-cols-2 gap-3 border-y border-line py-3">
        <Amount label="Paid so far" cents={sumOf(shown, paidOn)} />
        <Amount label="Balance due" cents={sumOf(shown, balanceOf)} />
        {nights > 0 && <Amount label="Per night" cents={Math.round(addUp(shown).total / nights)} />}
        {nights > 0 && <Amount label="Per night, each" cents={Math.round(addUp(shown).each / nights)} />}
      </dl>

      {payments.length > 0 && (
        <Section title="Payments">
          {payments.map((p) => (
            <Row key={p.cost.id + p.id} onClick={() => open(p.cost)} right={p.amount === null ? '' : formatMoney(p.amount)}>
              <span className="block break-words">{[p.label, nameOf(p.cost)].filter(Boolean).join(', ')}</span>
              <span className="flex flex-wrap items-center gap-x-2 text-sm text-muted">
                {p.paidDate ? `Paid ${formatRange(p.paidDate, p.paidDate)}` : p.dueDate ? `Due ${formatRange(p.dueDate, p.dueDate)}` : 'No due date'}
                {isOverdue(p, today) && <span className="font-semibold text-danger">Overdue</span>}
              </span>
            </Row>
          ))}
        </Section>
      )}

      {groupCosts(shown, itemMap).map(({ group, costs: list }) => (
        <Section key={group} title={groupNames[group]} sum={list.length > 1 ? formatMoney(addUp(list).total) : undefined}>
          {list.map((cost) => {
            const { total, each } = costSum(cost)
            const locked = costStatus(cost, itemMap) === 'locked'
            return (
              <Row key={cost.id} onClick={() => open(cost)} right={cost.amount === null ? 'No price' : formatMoney(total)} under={cost.amount === null ? '' : `${formatMoney(each)} each`}>
                <span className="flex items-center gap-2">
                  <LockIcon locked={locked} className="size-4 text-muted" />
                  <span className="sr-only">{locked ? 'Locked in' : 'Tentative'}</span>
                  <span className="min-w-0 break-words">{nameOf(cost)}</span>
                </span>
              </Row>
            )
          })}
        </Section>
      ))}

      {missing.length > 0 && (
        <Section title="Price missing">
          {missing.map((item) => (
            <Row key={item.id} onClick={() => plan.openItem(item)} right="">
              <span className="block break-words">{plan.titleOf(item)}</span>
              <span className="block text-sm text-muted">{formatDay(item.start.date)}</span>
            </Row>
          ))}
        </Section>
      )}
    </div>
  )
}

/** Three across, or one under the other where there is no room for long amounts. */
function Figure({ label, costs }: { label: string; costs: Cost[] }) {
  const { total, each } = addUp(costs)
  return (
    <div className="grid min-w-0 grid-cols-[1fr_auto] gap-x-2 pb-1 @min-[20rem]:block @min-[20rem]:px-2 @min-[20rem]:pb-0 first:pl-0 last:pr-0">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="row-span-2 self-center font-serif text-xl leading-tight break-words tabular-nums">{formatMoney(total)}</dd>
      <dd className="text-sm break-words text-muted tabular-nums">{formatMoney(each)} each</dd>
    </div>
  )
}

function Amount({ label, cents }: { label: string; cents: number }) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="text-lg font-medium break-words tabular-nums">{formatMoney(cents)}</dd>
    </div>
  )
}

function Section({ title, sum, children }: { title: string; sum?: string; children: ReactNode }) {
  return (
    <section className="pt-4">
      <h2 className="flex justify-between text-sm text-muted"><span>{title}</span><span className="tabular-nums">{sum}</span></h2>
      <ul aria-label={title} className="divide-y divide-line">{children}</ul>
    </section>
  )
}

function Row({ right, under, onClick, children }: { right: string; under?: string; onClick: () => void; children: ReactNode }) {
  return (
    <li>
      <button className="flex min-h-12 w-full items-center gap-3 py-1.5 text-left" onClick={onClick}>
        <span className="min-w-0 flex-1">{children}</span>
        <span className="shrink-0 text-right tabular-nums">
          <span className="block">{right}</span>
          {under && <span className="block text-sm text-muted">{under}</span>}
        </span>
      </button>
    </li>
  )
}
