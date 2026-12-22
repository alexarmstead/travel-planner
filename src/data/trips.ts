import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore'
import { auth, db } from '../firebase'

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
  ownerEmail: string
}

const trips = collection(db, 'trips')
const myEmail = () => auth.currentUser?.email ?? ''
const stamp = () => ({ updatedAt: serverTimestamp(), updatedBy: myEmail() })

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

export async function createTrip(fields: Pick<TripFields, 'name' | 'startDate' | 'endDate'>) {
  const ref = doc(trips)
  await setDoc(ref, {
    ...fields,
    travelerNames: [],
    notes: '',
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

export const removeMember = (id: string, email: string) =>
  updateDoc(doc(trips, id), { memberEmails: arrayRemove(email), ...stamp() })

export const deleteTrip = (id: string) => deleteDoc(doc(trips, id))
