import type { CostEditor } from '../../hooks/useCosts'
import { useDelayedDelete } from '../../hooks/useDelayedDelete'
import { blankPayment, isOverdue, paymentId, paymentsOf } from '../../lib/costs'
import { todayIso } from '../../lib/dates'
import { moneyInput, parseMoney } from '../../lib/money'
import type { Payment } from '../../lib/types'
import { DateField, TextField } from '../Fields'

/** Failures are reported where the change is saved. */
const ignore = () => undefined

export function Payments({ editor, offline }: { editor: CostEditor; offline: boolean }) {
  const { cost, draft, savePayment } = editor
  // The sheet covers the usual Undo notice, so a removed payment offers it in place.
  const { pending, remove, undo } = useDelayedDelete(ignore)
  const payments = paymentsOf(cost)
  const removePayment = (id: string, label: string) => {
    if (draft) return savePayment(id, null)
    remove({ id, label, commit: async () => savePayment(id, null) })
  }
  return (
    <div>
      {payments.length > 0 && (
        <ul aria-label="Payments" className="space-y-3">
          {payments.map(([id, payment]) =>
            pending?.id === id ? (
              <li key={id} role="status" className="flex items-center justify-between rounded-lg border border-line pl-3">
                <span className="min-w-0 truncate text-muted">Deleted {pending.label}</span>
                <button type="button" className="btn btn-quiet" onClick={undo}>Undo</button>
              </li>
            ) : (
              <PaymentCard
                key={id}
                payment={payment}
                offline={offline}
                save={(changes) => savePayment(id, changes)}
                onDelete={() => removePayment(id, payment.label || 'payment')}
              />
            ),
          )}
        </ul>
      )}
      <button
        type="button"
        className="btn btn-quiet -ml-4"
        disabled={offline}
        onClick={() => savePayment(paymentId(), blankPayment(payments.length ? '' : 'Deposit'))}
      >
        Add payment
      </button>
    </div>
  )
}

interface CardProps {
  payment: Payment
  offline: boolean
  save: (changes: Partial<Payment>) => void
  onDelete: () => void
}

function PaymentCard({ payment, offline, save, onDelete }: CardProps) {
  const paid = payment.paidDate !== ''
  return (
    <li className="rounded-lg border border-line p-3 pb-1">
      <div className="grid grid-cols-2 gap-3">
        <TextField label="Payment" value={payment.label} disabled={offline} onSave={(label) => save({ label })} />
        <TextField
          label="Amount (total, USD)"
          inputMode="decimal"
          value={moneyInput(payment.amount)}
          disabled={offline}
          onSave={(text) => {
            const amount = parseMoney(text)
            if (amount !== undefined) save({ amount })
          }}
        />
        <DateField label={isOverdue(payment, todayIso()) ? 'Due (overdue)' : 'Due'} clearable value={payment.dueDate} disabled={offline} onSave={(dueDate) => save({ dueDate })} />
        {paid && <DateField label="Paid on" value={payment.paidDate} disabled={offline} onSave={(paidDate) => save({ paidDate })} />}
      </div>
      <div className="mt-1 flex justify-between">
        <label className="flex min-h-11 items-center gap-2 pr-3">
          <input
            type="checkbox"
            className="size-5 accent-accent"
            checked={paid}
            disabled={offline}
            onChange={(e) => save({ paidDate: e.target.checked ? todayIso() : '' })}
          />
          Paid
        </label>
        <button type="button" className="btn -mr-3 px-3 text-danger" disabled={offline} onClick={onDelete}>Delete</button>
      </div>
    </li>
  )
}
