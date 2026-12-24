import type { CostEditor } from '../../hooks/useCosts'
import { balanceOf, costSum, isPaid, paidOn } from '../../lib/costs'
import { formatMoney, moneyInput, parseMoney } from '../../lib/money'
import type { Basis } from '../../lib/types'
import { TextField } from '../Fields'

const bases: [Basis, string][] = [['perPerson', 'Per person'], ['total', 'Total']]

/** Price, who it is for, and whether it is paid. */
export function PriceFields({ editor, offline }: { editor: CostEditor; offline: boolean }) {
  const { cost, save } = editor
  const { total, each } = costSum(cost)
  const paid = paidOn(cost)
  // Who a price is for only matters once there is one.
  const blank = cost.amount === null
  return (
    <section className="space-y-3" aria-label="Price">
      <div className="grid grid-cols-2 items-end gap-3">
        <TextField
          label="Price (USD)"
          inputMode="decimal"
          value={moneyInput(cost.amount)}
          disabled={offline}
          onSave={(text) => {
            const amount = parseMoney(text)
            if (amount !== undefined) save({ amount })
          }}
        />
        {!blank && (
          <TextField
            label="People"
            inputMode="numeric"
            value={String(cost.people)}
            disabled={offline}
            onSave={(text) => /^[1-9]\d?$/.test(text.trim()) && save({ people: Number(text) })}
          />
        )}
      </div>
      {!blank && <div role="group" aria-label="Price is" className="grid grid-cols-2 overflow-hidden rounded-lg border border-line">
        {bases.map(([basis, label]) => (
          <button
            key={basis}
            type="button"
            className="min-h-11 px-2 font-medium text-muted aria-pressed:bg-accent aria-pressed:text-on-accent disabled:opacity-70"
            aria-pressed={cost.basis === basis}
            disabled={offline}
            onClick={() => cost.basis === basis || save({ basis })}
          >
            {label}
          </button>
        ))}
      </div>}
      {cost.amount !== null && <p>{formatMoney(each)} per person · {formatMoney(total)} total</p>}
      {!blank && (
        <label className="flex min-h-11 items-center gap-2.5">
          {/* The tick settles the whole price, and takes the place of any payments entered one by one before. */}
          <input type="checkbox" className="size-5 accent-accent" checked={isPaid(cost)} disabled={offline} onChange={(e) => save({ paid: e.target.checked, payments: {} })} />
          Paid
        </label>
      )}
      {!blank && paid > 0 && !isPaid(cost) && <p>{formatMoney(paid)} paid · {formatMoney(balanceOf(cost))} balance due</p>}
    </section>
  )
}
