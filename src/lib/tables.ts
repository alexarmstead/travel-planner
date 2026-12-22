import { addUp, balanceOf, costStatus, paidOn } from './costs'
import { daysBetween, formatDay } from './dates'
import { formatMoney } from './money'
import { formatTime } from './times'
import type { Cost, Item, Place } from './types'

export interface Table {
  head: string[]
  rows: string[][]
}

const byStart = (a: Item, b: Item) => a.start.date.localeCompare(b.start.date) || a.start.time.localeCompare(b.start.time) || a.sortOrder - b.sortOrder
const clock = (time: string) => (time ? formatTime(time) : '')

export function flightsTable(items: Item[], places: Map<string, Place>): Table {
  const name = (id: string) => places.get(id)?.name ?? ''
  return {
    head: ['Date', 'Departs', 'Arrives', 'From', 'To', 'Flight', 'Airline', 'Confirmation', 'Status'],
    rows: items.filter((i) => i.type === 'flight').sort(byStart).map((i) => {
      const later = daysBetween(i.start.date, i.end.date)
      const arrives = [clock(i.end.time), later ? `(${later > 0 ? '+' : '−'}${Math.abs(later)} day)` : ''].filter(Boolean).join(' ')
      return [formatDay(i.start.date), clock(i.start.time), arrives, name(i.placeId), name(i.toPlaceId), i.flightNumber, i.provider, i.confirmation, statusText(i.status)]
    }),
  }
}

export function hotelsTable(items: Item[], places: Map<string, Place>): Table {
  return {
    head: ['Check-in', 'Check-out', 'Nights', 'Hotel', 'Address', 'Room', 'Included', 'Confirmation', 'Status'],
    rows: items.filter((i) => i.type === 'stay').sort(byStart).map((i) => {
      const place = places.get(i.placeId)
      return [
        formatDay(i.start.date), formatDay(i.end.date), String(Math.max(1, daysBetween(i.start.date, i.end.date))),
        i.title || place?.name || '', place?.address ?? '', i.roomType, i.inclusions, i.confirmation, statusText(i.status),
      ]
    }),
  }
}

const statusText = (status: Item['status']) => (status === 'locked' ? 'Locked in' : 'Tentative')

export function costsTable(costs: Cost[], items: Map<string, Item>, nameOf: (cost: Cost) => string): Table {
  const priced = costs.filter((c) => c.amount !== null)
  const row = (name: string, status: string, list: Cost[]) => {
    const { total, each } = addUp(list)
    const paid = list.reduce((sum, c) => sum + paidOn(c), 0)
    const due = list.reduce((sum, c) => sum + balanceOf(c), 0)
    return [name, status, formatMoney(each), formatMoney(total), formatMoney(paid), formatMoney(due)]
  }
  return {
    head: ['Item', 'Status', 'Per person', 'Total', 'Paid', 'Balance due'],
    rows: [...priced.map((c) => row(nameOf(c), statusText(costStatus(c, items)), [c])), ...(priced.length > 1 ? [row('Total', '', priced)] : [])],
  }
}

/** For pasting into a spreadsheet. */
export const toTsv = ({ head, rows }: Table) => [head, ...rows].map((row) => row.map((cell) => cell.replace(/[\t\n]+/g, ' ')).join('\t')).join('\n')

