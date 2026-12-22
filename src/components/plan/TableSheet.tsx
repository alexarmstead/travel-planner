import { useState } from 'react'
import type { Planner } from '../../hooks/usePlanner'
import { costsTable, flightsTable, hotelsTable, toTsv, type Table } from '../../lib/tables'
import { Sheet } from '../Sheet'

export const tableNames = { flights: 'Flights', hotels: 'Hotels', costs: 'Costs' }
export type TableKind = keyof typeof tableNames

function tableFor(plan: Planner, kind: TableKind): Table {
  if (kind === 'flights') return flightsTable(plan.items, plan.placeMap)
  if (kind === 'hotels') return hotelsTable(plan.items, plan.placeMap)
  return costsTable(plan.costs, plan.itemMap, (cost) => {
    const item = plan.itemMap.get(cost.itemId)
    return item ? plan.titleOf(item) : cost.label || 'Cost'
  })
}

export function TableSheet({ plan, kind, onClose }: { plan: Planner; kind: TableKind; onClose: () => void }) {
  const [copied, setCopied] = useState(false)
  const table = tableFor(plan, kind)
  return (
    <Sheet title={tableNames[kind]} closeLabel="Done" onClose={onClose}>
      {table.rows.length === 0 ? <p className="py-6 text-muted">Nothing here yet.</p> : (
        <>
          <button className="btn btn-quiet -ml-4" onClick={() => navigator.clipboard.writeText(toTsv(table)).then(() => setCopied(true), () => undefined)}>
            {copied ? 'Copied' : 'Copy'}
          </button>
          <div className="-mx-5 overflow-x-auto px-5 pb-2">
            <table className="w-max min-w-full border-collapse text-left text-sm select-text">
              <thead>
                <tr>{table.head.map((h) => <th key={h} className="border-b border-line py-2 pr-4 font-medium whitespace-nowrap text-muted">{h}</th>)}</tr>
              </thead>
              <tbody>
                {table.rows.map((row, i) => (
                  <tr key={i}>{row.map((cell, j) => <td key={j} className="max-w-56 border-b border-line py-2 pr-4 align-top break-words">{cell}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Sheet>
  )
}
