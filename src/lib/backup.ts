import { isTripDate } from './dates'
import type { Cost, Item, Place } from './types'

export interface Backup {
  format: 'trips-backup'
  version: 1
  trip: { name: string; startDate: string; endDate: string; travelerNames: string[]; notes: string }
  places: Place[]
  items: Item[]
  costs: Cost[]
}

/** Who changed a record last is an email address, and stays out of the file. */
const plain = <T extends object>(list: T[]) => list.map(({ updatedAt: _, updatedBy: __, ...rest }: T & { updatedAt?: unknown; updatedBy?: unknown }) => rest as unknown as T)

/** Everything about a trip except who it is shared with and the routes, which are worked out again. */
export const buildBackup = (trip: Backup['trip'], places: Place[], items: Item[], costs: Cost[]): Backup => ({
  format: 'trips-backup',
  version: 1,
  trip: { name: trip.name, startDate: trip.startDate, endDate: trip.endDate, travelerNames: trip.travelerNames, notes: trip.notes },
  places: plain(places), items: plain(items), costs: plain(costs),
})

const LIMIT = 2000
const records = (list: unknown): { id: string }[] =>
  Array.isArray(list) && list.length <= LIMIT && list.every((r) => r && typeof r.id === 'string' && /^[\w-]{1,64}$/.test(r.id)) ? list : fail()
const fail = (): never => {
  throw new Error('not a backup')
}

/** Reads a backup file, refusing anything that is not one. */
export function readBackup(text: string): Backup {
  let data: Partial<Backup>
  try {
    data = JSON.parse(text)
  } catch {
    return fail()
  }
  const trip = data?.trip
  if (data?.format !== 'trips-backup' || data.version !== 1 || !trip) return fail()
  if (typeof trip.name !== 'string' || !isTripDate(trip.startDate) || !isTripDate(trip.endDate) || trip.endDate < trip.startDate) return fail()
  return {
    format: 'trips-backup',
    version: 1,
    trip: { name: trip.name, startDate: trip.startDate, endDate: trip.endDate, travelerNames: Array.isArray(trip.travelerNames) ? trip.travelerNames.map(String) : [], notes: String(trip.notes ?? '') },
    places: records(data.places) as Place[],
    items: records(data.items) as Item[],
    costs: records(data.costs) as Cost[],
  }
}
