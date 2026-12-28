import { collection, deleteDoc, deleteField, doc, onSnapshot, setDoc, updateDoc, writeBatch, type WriteBatch } from 'firebase/firestore'
import { db } from '../firebase'
import type { AssistantMemory } from '../lib/memory'
import type { BusyFields } from '../lib/gcal'
import type { BookingFields, CostFields, HomeFields, ItemFields, LinkFields, PlaceFields, RouteFields } from '../lib/types'
import { stamp } from './stamp'

export const recordsOf = (tripId: string, kind: string) => collection(db, 'trips', tripId, kind)

function store<Fields extends object>(kind: string) {
  return {
    watch: (
      tripId: string,
      onData: (records: (Fields & { id: string })[], fromCache: boolean) => void,
      onError: (error: Error) => void,
    ) =>
      onSnapshot(
        recordsOf(tripId, kind),
        { includeMetadataChanges: true },
        (s) => onData(s.docs.map((d) => ({ ...(d.data() as Fields), id: d.id })), s.metadata.fromCache),
        onError,
      ),
    /** Returns the new id at once; `saved` settles when the server has it. */
    add: (tripId: string, fields: Fields) => {
      const ref = doc(recordsOf(tripId, kind))
      return { id: ref.id, saved: setDoc(ref, { ...fields, ...stamp() }) }
    },
    /** Adds under a known id, so adding the same thing from two devices makes one record. */
    put: (tripId: string, id: string, fields: Fields) => setDoc(doc(recordsOf(tripId, kind), id), { ...fields, ...stamp() }),
    /** Sends only the changed fields, so edits to different fields never overwrite each other. */
    update: (tripId: string, id: string, changes: Partial<Fields>) =>
      updateDoc(doc(recordsOf(tripId, kind), id), { ...changes, ...stamp() }),
    /** Changes one entry inside a record, such as `payments.p1`, and leaves its neighbors alone. Null removes it. */
    updateEntry: (tripId: string, id: string, path: string, changes: object | null) => {
      const fields = changes
        ? Object.fromEntries(Object.entries(changes).map(([key, value]) => [`${path}.${key}`, value]))
        : { [path]: deleteField() }
      return updateDoc(doc(recordsOf(tripId, kind), id), { ...fields, ...stamp() })
    },
    remove: (tripId: string, id: string) => deleteDoc(doc(recordsOf(tripId, kind), id)),
  }
}

export const places = store<PlaceFields>('places')
const itemStore = store<ItemFields>('items')
/** A plan's booking number, under the plan's id. Kept apart because the rules can hide a whole record, not one field. */
export const bookings = store<BookingFields>('bookings')

/** Sets a plan without its booking number, and the number beside it. */
export function setItem(batch: WriteBatch, tripId: string, id: string, { confirmation, ...fields }: ItemFields) {
  batch.set(doc(recordsOf(tripId, 'items'), id), { ...fields, confirmation: '', ...stamp() })
  if (confirmation) batch.set(doc(recordsOf(tripId, 'bookings'), id), { confirmation, ...stamp() })
}

export const items = {
  watch: itemStore.watch,
  updateEntry: itemStore.updateEntry,
  add: (tripId: string, fields: ItemFields) => {
    const { id } = doc(recordsOf(tripId, 'items'))
    const batch = writeBatch(db)
    setItem(batch, tripId, id, fields)
    return { id, saved: batch.commit() }
  },
  update: (tripId: string, id: string, changes: Partial<ItemFields>) => {
    const { confirmation } = changes
    if (confirmation === undefined) return itemStore.update(tripId, id, changes)
    const batch = writeBatch(db)
    batch.update(doc(recordsOf(tripId, 'items'), id), { ...changes, confirmation: '', ...stamp() })
    batch.set(doc(recordsOf(tripId, 'bookings'), id), { confirmation, ...stamp() })
    return batch.commit()
  },
}

/** Moves the numbers that older versions of the app kept in the plan itself. */
export async function moveBookings(tripId: string, old: { id: string; confirmation: string }[]) {
  for (const { id, confirmation } of old) await items.update(tripId, id, { confirmation })
}

/** One record, `view`: the code in the trip's link. Without it there is no link. */
export const link = store<LinkFields>('link')
/** Who came by the link, by email. */
export const joins = store<LinkFields>('joins')
export const costs = store<CostFields>('costs')
export const legs = store<RouteFields>('legs')
/** One record, `memory`: what the assistant keeps for this trip. */
export const assistant = store<AssistantMemory>('assistant')
/** Each person's own Google Calendar events on the trip's dates, by their user id. */
export const busy = store<BusyFields>('busy')

/** One record, `home`: where the trip starts and ends. */
export const home = store<HomeFields>('home')

/** A plan's price and booking number go with it. */
export function removeItem(tripId: string, id: string, costIds: string[]) {
  const batch = writeBatch(db)
  batch.delete(doc(recordsOf(tripId, 'items'), id))
  batch.delete(doc(recordsOf(tripId, 'bookings'), id))
  for (const costId of costIds) batch.delete(doc(recordsOf(tripId, 'costs'), costId))
  return batch.commit()
}

export function updateOrder(tripId: string, changes: { id: string; sortOrder: number }[]) {
  const batch = writeBatch(db)
  for (const { id, sortOrder } of changes) batch.update(doc(recordsOf(tripId, 'items'), id), { sortOrder, ...stamp() })
  return batch.commit()
}
