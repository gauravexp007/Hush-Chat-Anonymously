import { API_BASE } from './base';
import type { Message, Person, Room, SessionUser, ThemeName } from './types';

const TOKEN_KEY = 'alibi-token';

/** Free servers sleep. Give a cold start time to wake up. */
const TIMEOUT_MS = 75_000;
const RETRY_WAIT_MS = 4_000;

const DOWN = 'The chat server is not awake. Try again in a minute.';
const OFFLINE = 'The server did not answer. Check your connection and try again.';

const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

let token = typeof localStorage === 'undefined' ? '' : localStorage.getItem(TOKEN_KEY) ?? '';

export function setToken(next: string | null) {
  token = next ?? '';
  if (next) localStorage.setItem(TOKEN_KEY, next);
  else localStorage.removeItem(TOKEN_KEY);
}

export function getToken() {
  return token;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

function isDown(status: number) {
  return status === 502 || status === 503 || status === 504;
}

async function fetchOnce(url: string, init: RequestInit) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (token) headers.set('authorization', `Bearer ${token}`);
  if (init.body && !(init.body instanceof FormData)) headers.set('content-type', 'application/json');
  const url = `${API_BASE}${path}`;
  const options: RequestInit = { ...init, headers };

  let res: Response | null = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      res = await fetchOnce(url, options);
    } catch {
      // No answer at all: a cold start looks the same as a lost connection.
      if (attempt === 0) {
        await sleep(RETRY_WAIT_MS);
        continue;
      }
      throw new ApiError(OFFLINE, 0);
    }
    if (isDown(res.status) && attempt === 0) {
      // Server is asleep or restarting. Wait, then try once more.
      await sleep(RETRY_WAIT_MS);
      continue;
    }
    break;
  }

  if (!res) throw new ApiError(OFFLINE, 0);

  if (!res.ok) {
    let message = 'Something went wrong. Try again.';
    try {
      const data = await res.json();
      if (typeof data.detail === 'string') message = data.detail;
      else if (Array.isArray(data.detail) && data.detail[0]?.msg) message = data.detail[0].msg;
    } catch {
      /* keep the generic message */
    }
    // 404, 502 and 503 usually mean the server is not there, not a bad password.
    if (message === 'Something went wrong. Try again.' && isDown(res.status)) {
      message = DOWN;
    } else if (message === 'Something went wrong. Try again.' && res.status >= 404) {
      message = 'The server did not answer. Try again in a minute.';
    }
    throw new ApiError(message, res.status);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

/** Wake a sleeping server while the user is still on the sign-in page. */
export function warmServer() {
  if (typeof fetch === 'undefined') return;
  const controller =
    typeof AbortController === 'undefined' ? undefined : new AbortController();
  fetch(`${API_BASE}/api/health`, {
    signal: controller?.signal,
    cache: 'no-store',
  }).catch(() => undefined);
  if (controller) window.setTimeout(() => controller.abort(), 80_000);
}

export interface AuthResponse {
  deviceToken?: string;
  token: string;
  user: SessionUser;
  rooms?: Room[];
}

export const api = {
  checkUsername: (username: string) =>
    request<{ available: boolean; reason: string }>(
      `/api/auth/check?username=${encodeURIComponent(username)}`,
    ),
  signupStart: (body: { contact: string; username: string; password: string }) =>
    request<{ contact: string; kind: 'email' | 'phone'; sent: boolean; devCode?: string | null }>(
      '/api/auth/signup/start',
      { method: 'POST', body: JSON.stringify(body) },
    ),
  signupVerify: (body: { contact: string; code: string }) =>
    request<AuthResponse>('/api/auth/signup/verify', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  google: (body: { idToken: string; username?: string; password?: string }) =>
    request<AuthResponse | { needsUsername: true; email: string }>('/api/auth/google', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  oneTap: (deviceToken: string) =>
    request<AuthResponse>('/api/auth/one-tap', {
      method: 'POST',
      body: JSON.stringify({ deviceToken }),
    }),
  forgetOneTap: (deviceToken: string) =>
    request<{ ok: boolean }>('/api/auth/one-tap/forget', {
      method: 'POST',
      body: JSON.stringify({ deviceToken }),
    }),
  login: (body: { username: string; password: string }) =>
    request<AuthResponse>('/api/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  me: () => request<{ user: SessionUser }>('/api/auth/me'),
  saveStyle: (body: {
    theme?: ThemeName;
    wallpaper?: string;
    username?: string;
    nickname?: string;
    nicknameMode?: 'default' | 'ask';
  }) =>
    request<{ user: SessionUser }>('/api/auth/me', { method: 'PATCH', body: JSON.stringify(body) }),
  changePassword: (body: { current: string; next: string }) =>
    request<{ token: string; deviceToken?: string }>('/api/auth/password', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  forgot: (email: string) =>
    request<{ sent: boolean; mailSent?: boolean; devLink?: string }>('/api/auth/forgot', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  reset: (body: { token: string; password: string }) =>
    request<AuthResponse>('/api/auth/reset', { method: 'POST', body: JSON.stringify(body) }),
  wipe: () => request<{ ok: boolean }>('/api/me/wipe', { method: 'POST' }),

  rooms: () => request<{ rooms: Room[] }>('/api/rooms'),
  room: (id: string) =>
    request<{ room: Room; people: Person[]; typingUserIds: string[]; muted: boolean }>(
      `/api/rooms/${id}`,
    ),
  messages: (id: string, before?: number) =>
    request<{ messages: Message[]; hasMore: boolean; people: Person[] }>(
      `/api/rooms/${id}/messages${before ? `?before=${before}` : ''}`,
    ),
  send: (id: string, body: { body: string; kind?: string; replyToId?: string | null }) =>
    request<{ message: Message }>(`/api/rooms/${id}/messages`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  react: (roomId: string, messageId: string, emoji: string) =>
    request<{ reactions: Message['reactions'] }>(
      `/api/rooms/${roomId}/messages/${messageId}/reactions`,
      { method: 'POST', body: JSON.stringify({ emoji }) },
    ),
  removeMessage: (roomId: string, messageId: string) =>
    request<{ ok: boolean }>(`/api/rooms/${roomId}/messages/${messageId}`, { method: 'DELETE' }),
  search: (roomId: string, q: string) =>
    request<{ messageIds: string[] }>(
      `/api/rooms/${roomId}/search?q=${encodeURIComponent(q)}`,
    ),
  read: (roomId: string) =>
    request<{ ok: boolean }>(`/api/rooms/${roomId}/read`, { method: 'POST' }),
  createRoom: (body: {
    name: string;
    kind: 'room' | 'club';
    topic?: string;
    approval?: boolean;
    lifetime?: 'permanent' | 'temporary';
  }) =>
    request<{ room: Room; roomId: string }>('/api/rooms', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  joinRoom: (code: string, nickname = '') =>
    request<{ room: Room; roomId: string; status?: 'active' | 'pending' }>('/api/rooms/join', {
      method: 'POST',
      body: JSON.stringify({ code, nickname }),
    }),
  setNickname: (roomId: string, nickname: string) =>
    request<{ nickname: string }>(`/api/rooms/${roomId}/nickname`, {
      method: 'POST',
      body: JSON.stringify({ nickname }),
    }),
  leaveRoom: (roomId: string) =>
    request<{ ok: boolean }>(`/api/rooms/${roomId}/leave`, { method: 'POST' }),
  moderate: (roomId: string, userId: string, action: 'mute' | 'unmute' | 'kick' | 'ban' | 'unban') =>
    request<{ ok: boolean; people: Person[] }>(`/api/rooms/${roomId}/members/${userId}/${action}`, {
      method: 'POST',
    }),
  report: (roomId: string, body: { targetId?: string; messageId?: string; reason: string }) =>
    request<{ ok: boolean }>(`/api/rooms/${roomId}/report`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  leaveRoomById: (roomId: string) =>
    request<{ ok: boolean }>(`/api/rooms/${roomId}/leave`, { method: 'POST' }),
  block: (roomId: string, targetId: string) =>
    request<{ blocked: string[] }>(`/api/rooms/${roomId}/block/${targetId}`, { method: 'POST' }),

  clubs: (q = '') =>
    request<{
      clubs: Array<{
        id: string;
        name: string;
        topic: string;
        memberCount: number;
        openJoin: boolean;
        joined: boolean;
        pending: boolean;
        role: string | null;
        people: Person[];
      }>;
    }>(`/api/clubs${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  joinClub: (id: string) =>
    request<{ status: string }>(`/api/clubs/${id}/join`, { method: 'POST' }),
  clubRequests: (id: string) =>
    request<{ requests: Array<{ id: string; mask: string; color: string; at: number }> }>(
      `/api/clubs/${id}/requests`,
    ),
  decide: (clubId: string, userId: string, action: 'approve' | 'deny') =>
    request<{ ok: boolean }>(`/api/clubs/${clubId}/requests/${userId}/${action}`, {
      method: 'POST',
    }),

  blocks: () =>
    request<{ blocked: Array<{ id: string; mask: string; color: string }> }>('/api/me/blocks'),
  unblock: (id: string) =>
    request<{ ok: boolean }>(`/api/me/blocks/${id}`, { method: 'DELETE' }),

  upload: async (file: Blob, name = 'drawing.png') => {
    const data = new FormData();
    data.append('file', file, name);
    return request<{ id: string; url: string }>('/api/media', { method: 'POST', body: data });
  },
};

export const DEMO_LOGIN = { username: 'host', password: 'hush-demo-2026' };
