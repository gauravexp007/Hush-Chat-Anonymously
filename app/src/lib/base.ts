/**
 * Address of the hush server.
 *
 * Empty by default: the app then calls its own host, and the dev server
 * forwards /api and /ws to the backend. Set VITE_API_URL when the site and
 * the server live on different hosts, for example
 * VITE_API_URL=https://hush-api.onrender.com
 */

const raw = (import.meta.env.VITE_API_URL ?? '').trim().replace(/\/+$/, '');

export const API_BASE = raw;

/** Same host, but with the ws:// or wss:// scheme the socket needs. */
export const WS_BASE = raw ? raw.replace(/^http/, 'ws') : '';
