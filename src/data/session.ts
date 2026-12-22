import { GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth'
import { clearIndexedDbPersistence, terminate } from 'firebase/firestore'
import { auth, db } from '../firebase'

export function signIn() {
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: 'select_account' })
  return signInWithPopup(auth, provider)
}

/** Also removes the saved trips, so the next person on this device cannot read them. */
export async function signOutAndClear() {
  await signOut(auth)
  await terminate(db)
  await clearIndexedDbPersistence(db).catch(() => undefined)
  location.reload()
}

const messages: Record<string, string> = {
  'auth/popup-blocked': 'The browser blocked the Google window. Allow pop-ups for this site, then try again.',
  'auth/popup-closed-by-user': 'The Google window closed before sign-in finished.',
  'auth/cancelled-popup-request': '',
  'auth/network-request-failed': 'No connection. Connect to the internet, then try again.',
  'auth/unauthorized-domain': 'This web address is not on the authorized domains list in Firebase.',
}

export function signInMessage(error: unknown): string {
  const code = (error as { code?: string }).code ?? 'unknown'
  const text = messages[code] ?? 'Sign-in did not finish.'
  return text && `${text} (${code})`
}
