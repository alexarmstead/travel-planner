import {
  arrayRemove,
  arrayUnion,
  collection,
  doc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore'
import { db } from '../firebase'
import { recordsOf } from './records'
import { myEmail, stamp } from './stamp'

export interface TripFields {
  name: string
  startDate: string
  endDate: string
  travelerNames: string[]
  notes: string
}

export interface Trip extends TripFields {
  id: string
  memberEmails: string[]
  /** Members who may only look. Older trips have no such list. */
  viewerEmails?: string[]
  ownerEmail: string
}

const trips = collection(db, 'trips')

export interface TripsSnapshot {
  trips: Trip[]
  fromCache: boolean
}

export function watchTrips(
  email: string,
  onData: (snapshot: TripsSnapshot) => void,
  onError: (error: Error) => void,
) {
  return onSnapshot(
    query(trips, where('memberEmails', 'array-contains', email)),
    { includeMetadataChanges: true },
    (snapshot) =>
      onData({
        trips: snapshot.docs
          .map((d) => ({ ...(d.data() as Omit<Trip, 'id'>), id: d.id }))
          .sort((a, b) => a.startDate.localeCompare(b.startDate)),
        fromCache: snapshot.metadata.fromCache,
      }),
    onError,
  )
}

export async function createTrip({ name, startDate, endDate }: Pick<TripFields, 'name' | 'startDate' | 'endDate'>, more: Partial<TripFields> = {}) {
  const ref = doc(trips)
  await setDoc(ref, {
    name, startDate, endDate,
    travelerNames: [],
    notes: '',
    ...more,
    ownerEmail: myEmail(),
    memberEmails: [myEmail()],
    ...stamp(),
  })
  return ref.id
}

/** Sends only the changed fields, so edits to different fields never overwrite each other. */
export const updateTrip = (id: string, changes: Partial<TripFields>) =>
  updateDoc(doc(trips, id), { ...changes, ...stamp() })

export const addMember = (id: string, email: string) =>
  updateDoc(doc(trips, id), { memberEmails: arrayUnion(email), ...stamp() })

/** Shares the trip with someone who may look and not change anything. */
export const addViewer = (id: string, email: string) =>
  updateDoc(doc(trips, id), { memberEmails: arrayUnion(email), viewerEmails: arrayUnion(email), ...stamp() })

/** Lets a member edit, or only look. */
export const setViewer = (id: string, email: string, viewer: boolean) =>
  updateDoc(doc(trips, id), { viewerEmails: viewer ? arrayUnion(email) : arrayRemove(email), ...stamp() })

/** The list of viewers is touched only on a trip that has one, so older trips keep their shape. */
export const removeMember = ({ id, viewerEmails }: Pick<Trip, 'id' | 'viewerEmails'>, email: string) =>
  updateDoc(doc(trips, id), { memberEmails: arrayRemove(email), ...(viewerEmails && { viewerEmails: arrayRemove(email) }), ...stamp() })

/** Joins a trip by its link, to look only. The rules check the code and refuse an old one. */
export function joinTrip(id: string, code: string) {
  const batch = writeBatch(db)
  batch.set(doc(recordsOf(id, 'joins'), myEmail()), { code, ...stamp() })
  batch.update(doc(trips, id), { memberEmails: arrayUnion(myEmail()), viewerEmails: arrayUnion(myEmail()), ...stamp() })
  return batch.commit()
}

export const isViewer = (trip: Pick<Trip, 'viewerEmails'>, email: string) => Boolean(trip.viewerEmails?.includes(email))

// The rules look up the trip for each record, and one batch allows 20 lookups.
const BATCH_LIMIT = 20

/** Takes the trip's records with it. The trip itself goes last, because the rules read it for each record. */
export async function deleteTrip(id: string) {
  const trip = doc(trips, id)
  const kinds = await Promise.all(['places', 'items', 'costs', 'bookings', 'legs', 'busy', 'assistant', 'home', 'joins', 'link'].map((kind) => getDocs(collection(trip, kind))))
  const refs = [...kinds.flatMap((s) => s.docs.map((d) => d.ref)), trip]
  for (let i = 0; i < refs.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db)
    for (const ref of refs.slice(i, i + BATCH_LIMIT)) batch.delete(ref)
    await batch.commit()
  }
}
