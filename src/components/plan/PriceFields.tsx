import type { CostEditor } from '../../hooks/useCosts'
import { balanceOf, costSum, paidOn } from '../../lib/costs'
import { formatMoney, moneyInput, parseMoney } from '../../lib/money'
import type { Basis } from '../../lib/types'
import { TextField } from '../Fields'
import { Payments } from './Payments'

const bases: [Basis, string][] = [['perPerson', 'Per person'], ['total', 'Total']]

/** Price, who it is for, and its payments. */
export function PriceFields({ editor, offline }: { editor: CostEditor; offline: boolean }) {
  const { cost, save } = editor
  const { total, each } = costSum(cost)
  const paid = paidOn(cost)
  // Who a price is for only matters once there is one.
  const blank = cost.amount === null && Object.keys(cost.payments).length === 0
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
        {blank ? <Payments editor={editor} offline={offline} /> : (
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
      {!blank && <Payments editor={editor} offline={offline} />}
      {cost.amount !== null && Object.keys(cost.payments).length > 0 && (
        <p>{formatMoney(paid)} paid · {formatMoney(balanceOf(cost))} balance due</p>
      )}
    </section>
  )
}
