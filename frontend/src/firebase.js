// Firebase SDK initialization is kept separate from the public Web App config so
// the landing page does not eagerly download the Firebase SDK bundle.
import { initializeApp } from 'firebase/app'
import { connectAuthEmulator, getAuth } from 'firebase/auth'
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore'
import { connectFunctionsEmulator, getFunctions } from 'firebase/functions'
import { firebaseConfig, firebaseConfigReady, useFirebaseEmulators } from './firebaseConfig'

export { firebaseConfigReady }

const app = initializeApp(firebaseConfig)

export const auth = getAuth(app)
export const db = getFirestore(app)
export const functions = getFunctions(app, 'us-central1')
if (useFirebaseEmulators) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099')
  connectFirestoreEmulator(db, '127.0.0.1', 8787)
  connectFunctionsEmulator(functions, '127.0.0.1', 5001)
}

export default app
