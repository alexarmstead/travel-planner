import { serverTimestamp } from 'firebase/firestore'
import { auth } from '../firebase'

export const myId = () => auth.currentUser?.uid ?? ''
/** A first name to show beside what a person brings to the trip. */
export const myName = () => auth.currentUser?.displayName?.split(' ')[0] || myEmail().split('@')[0]
export const myEmail = () => auth.currentUser?.email ?? ''

/** The security rules require this on every write. */
export const stamp = () => ({ updatedAt: serverTimestamp(), updatedBy: myEmail() })
