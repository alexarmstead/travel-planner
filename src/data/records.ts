import { collection, deleteDoc, doc, onSnapshot, setDoc, updateDoc, writeBatch } from 'firebase/firestore'
import { db } from '../firebase'
import type { ItemFields, PlaceFields } from '../lib/types'
import { stamp } from './stamp'

const recordsOf = (tripId: string, kind: string) => collection(db, 'trips', tripId, kind)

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
    remove: (tripId: string, id: string) => deleteDoc(doc(recordsOf(tripId, kind), id)),
  }
}

export const places = store<PlaceFields>('places')
export const items = store<ItemFields>('items')


export function updateOrder(tripId: string, changes: { id: string; sortOrder: number }[]) {
  const batch = writeBatch(db)
  for (const { id, sortOrder } of changes) batch.update(doc(recordsOf(tripId, 'items'), id), { sortOrder, ...stamp() })
  return batch.commit()
}
