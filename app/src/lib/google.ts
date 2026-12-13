import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import { firebaseApp } from './firebase';

const auth = getAuth(firebaseApp);

const provider = new GoogleAuthProvider();
// Always let the person pick the account they want.
provider.setCustomParameters({ prompt: 'select_account' });

export class GoogleError extends Error {}

/** Open the Google window and return the Firebase ID token. */
export async function googleIdToken(): Promise<string> {
  try {
    const result = await signInWithPopup(auth, provider);
    const token = await result.user.getIdToken();
    // The server reads the account from our own database, so drop this session.
    await signOut(auth).catch(() => undefined);
    if (!token) throw new GoogleError('Google did not send a sign-in token.');
    return token;
  } catch (error) {
    if (error instanceof GoogleError) throw error;
    const code = (error as { code?: string }).code ?? '';
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
      throw new GoogleError('The Google window was closed. Try again.');
    }
    if (code === 'auth/operation-not-allowed') {
      throw new GoogleError('Google sign-in is not switched on for this project yet.');
    }
    if (code === 'auth/unauthorized-domain') {
      throw new GoogleError('This site is not allowed for Google sign-in. Add it in Firebase.');
    }
    throw new GoogleError('Google could not sign you in. Try again.');
  }
}
