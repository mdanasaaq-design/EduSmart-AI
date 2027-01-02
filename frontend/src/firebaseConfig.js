export const useFirebaseEmulators = import.meta.env.DEV && import.meta.env.VITE_FIREBASE_EMULATORS === 'true'

export const firebaseConfig = useFirebaseEmulators ? {
  apiKey: 'demo-edusmart-local',
  projectId: 'demo-edusmart-ai',
} : {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

export const firebaseConfigReady = Object.values(firebaseConfig).every(
  (value) => typeof value === 'string' && value.trim().length > 0 && !value.startsWith('your_'),
)
