import type { SessionUser } from './types';

/** The last account used in this browser, kept for one-click sign in. */

const KEY = 'hush-remember';
const USER_KEY = 'hush-last-user';

export interface Remembered {
  username: string;
  token: string;
}

export function getRemembered(): Remembered | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as Partial<Remembered>;
    if (
      typeof data.username === 'string' &&
      typeof data.token === 'string' &&
      data.username &&
      data.token
    ) {
      return { username: data.username, token: data.token };
    }
  } catch {
    /* bad or blocked storage: no saved account */
  }
  return null;
}

export function rememberAccount(username: string, token?: string | null) {
  if (!username || !token) return;
  try {
    localStorage.setItem(KEY, JSON.stringify({ username, token }));
  } catch {
    /* storage may be full or blocked */
  }
}

export function clearRemembered() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

/**
 * The last known account details, so a refresh opens the chat at once.
 * The server checks the token again in the background.
 */
export function getCachedUser(): SessionUser | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as Partial<SessionUser>;
    if (typeof data.id === 'string' && typeof data.username === 'string' && data.id) {
      return data as SessionUser;
    }
  } catch {
    /* bad or blocked storage: no saved account */
  }
  return null;
}

export function cacheUser(user: SessionUser) {
  try {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  } catch {
    /* storage may be full or blocked */
  }
}

export function clearCachedUser() {
  try {
    localStorage.removeItem(USER_KEY);
  } catch {
    /* ignore */
  }
}
