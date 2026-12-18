/** The last account used in this browser, kept for one-click sign in. */

const KEY = 'hush-remember';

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
