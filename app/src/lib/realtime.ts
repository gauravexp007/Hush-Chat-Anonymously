/** One WebSocket for the whole tab: messages, reactions, typing, presence. */

import { WS_BASE } from './base';

export type SocketEvent = {
  type: string;
  roomId?: string;
  [key: string]: unknown;
};

type Listener = (event: SocketEvent) => void;

class Socket {
  private ws: WebSocket | null = null;
  private token = '';
  private listeners = new Set<Listener>();
  private retry = 0;
  private timer: number | null = null;
  private closed = true;
  private queue: string[] = [];
  private subscribed = new Set<string>();

  connect(token: string) {
    if (this.token === token && this.ws && this.ws.readyState <= 1) return;
    this.token = token;
    this.closed = false;
    this.open();
  }

  private open() {
    if (this.closed) return;
    const scheme = location.protocol === 'https:' ? 'wss' : 'ws';
    const origin = WS_BASE || `${scheme}://${location.host}`;
    const ws = new WebSocket(`${origin}/ws?token=${encodeURIComponent(this.token)}`);
    this.ws = ws;

    ws.onopen = () => {
      this.retry = 0;
      this.subscribed.forEach((roomId) => this.raw({ type: 'subscribe', roomId }));
      this.queue.forEach((message) => ws.send(message));
      this.queue = [];
    };

    ws.onmessage = (event) => {
      let data: SocketEvent;
      try {
        data = JSON.parse(event.data);
      } catch {
        return;
      }
      this.listeners.forEach((listener) => listener(data));
    };

    ws.onclose = () => {
      this.ws = null;
      if (this.closed) return;
      this.retry = Math.min(this.retry + 1, 6);
      if (this.timer) window.clearTimeout(this.timer);
      this.timer = window.setTimeout(() => this.open(), 500 * 2 ** (this.retry - 1));
    };
  }

  private raw(payload: Record<string, unknown>) {
    const text = JSON.stringify(payload);
    if (this.ws?.readyState === 1) this.ws.send(text);
    else this.queue.push(text);
  }

  subscribeRoom(roomId: string) {
    this.subscribed.add(roomId);
    this.raw({ type: 'subscribe', roomId });
  }

  typing(roomId: string, active: boolean) {
    this.raw({ type: 'typing', roomId, active });
  }

  read(roomId: string) {
    this.raw({ type: 'read', roomId });
  }

  on(listener: Listener) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  disconnect() {
    this.closed = true;
    this.subscribed.clear();
    if (this.timer) window.clearTimeout(this.timer);
    this.ws?.close();
    this.ws = null;
  }
}

export const socket = new Socket();
