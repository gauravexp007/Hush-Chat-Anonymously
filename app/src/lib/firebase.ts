import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getDatabase, type Database } from 'firebase/database';

// Values come from env when set, otherwise the hush web app defaults.
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY ?? 'AIzaSyDRT1R-9gDlCduRunUDXc2lr35jDMg1w-M',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ?? 'hush---chat-anonymously.firebaseapp.com',
  databaseURL:
    import.meta.env.VITE_FIREBASE_DATABASE_URL ??
    'https://hush---chat-anonymously-default-rtdb.firebaseio.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID ?? 'hush---chat-anonymously',
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ?? 'hush---chat-anonymously.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_SENDER_ID ?? '230621952768',
  appId: import.meta.env.VITE_FIREBASE_APP_ID ?? '1:230621952768:web:1b06a095a11906756511e5',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID ?? 'G-2XZJR5SJKN',
};

export const firebaseApp: FirebaseApp = initializeApp(firebaseConfig);

/** Live connection to the Firebase Realtime Database of this project. */
export const firebaseDb: Database = getDatabase(firebaseApp);

export const databaseUrl = firebaseConfig.databaseURL;

/**
 * Start Analytics only in a real browser build.
 * It is loaded late so it does not slow the first paint.
 */
export function startAnalytics() {
  if (!import.meta.env.PROD || typeof window === 'undefined') return;
  if (!firebaseConfig.measurementId) return;
  import('firebase/analytics')
    .then(({ getAnalytics, isSupported }) =>
      isSupported().then((ok) => {
        if (ok) getAnalytics(firebaseApp);
      }),
    )
    .catch(() => undefined);
}
