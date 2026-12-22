import { serverTimestamp } from 'firebase/firestore'
import { auth } from '../firebase'

export const myEmail = () => auth.currentUser?.email ?? ''

/** The security rules require this on every write. */
export const stamp = () => ({ updatedAt: serverTimestamp(), updatedBy: myEmail() })
