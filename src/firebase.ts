import { initializeApp } from 'firebase/app'
import { connectAuthEmulator, getAuth, GoogleAuthProvider, signInWithCredential } from 'firebase/auth'
import {
  connectFirestoreEmulator,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore'
import { firebaseConfig } from './firebaseConfig'

const useEmulator = import.meta.env.VITE_EMULATOR === '1'
export const isConfigured = useEmulator || Boolean(firebaseConfig.apiKey)

const app = initializeApp(
  isConfigured && !useEmulator ? firebaseConfig : { apiKey: 'demo', projectId: 'demo-trips' },
)
export const auth = getAuth(app)
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
})

// Test builds only; the bundler drops this block from the deployed app.
if (import.meta.env.VITE_EMULATOR === '1') {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  connectFirestoreEmulator(db, '127.0.0.1', 8080)
  Object.assign(window, {
    testSignIn: (email: string) =>
      signInWithCredential(
        auth,
        GoogleAuthProvider.credential(JSON.stringify({ sub: email, email, email_verified: true })),
      ).then(() => undefined),
  })
}
