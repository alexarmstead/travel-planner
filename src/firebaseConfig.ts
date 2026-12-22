import type { FirebaseOptions } from 'firebase/app'

// Safe to commit: this identifies the project, and firestore.rules protects the data.
// Paste the values from Firebase console > Project settings > Your apps.
export const firebaseConfig: FirebaseOptions = {
  apiKey: '',
  authDomain: '',
  projectId: '',
  appId: '',
}
