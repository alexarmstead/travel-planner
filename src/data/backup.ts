import { collection, doc, writeBatch } from 'firebase/firestore'
import { db } from '../firebase'
import type { Backup } from '../lib/backup'
import type { ItemFields } from '../lib/types'
import { setItem } from './records'
import { stamp } from './stamp'
import { createTrip } from './trips'

// The rules look up the trip for each record, and one batch allows 20 lookups.
const BATCH_LIMIT = 20

/** Makes a new trip from a backup, owned by whoever imports it. Returns its id. */
export async function importBackup({ trip, places, items, costs }: Backup): Promise<string> {
  const id = await createTrip(trip, { travelerNames: trip.travelerNames, notes: trip.notes })
  const writes = Object.entries({ places, costs }).flatMap(([kind, list]) =>
    list.map(({ id: recordId, ...fields }) => ({ ref: doc(collection(db, 'trips', id, kind), recordId), fields })),
  )
  for (let i = 0; i < writes.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db)
    for (const { ref, fields } of writes.slice(i, i + BATCH_LIMIT)) batch.set(ref, { ...fields, ...stamp() })
    await batch.commit()
  }
  // A plan can take two writes, for its booking number.
  for (let i = 0; i < items.length; i += BATCH_LIMIT / 2) {
    const batch = writeBatch(db)
    for (const { id: itemId, ...fields } of items.slice(i, i + BATCH_LIMIT / 2)) setItem(batch, id, itemId, { ...(fields as ItemFields), confirmation: String(fields.confirmation ?? '') })
    await batch.commit()
  }
  return id
}
