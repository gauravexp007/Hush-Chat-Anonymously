import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from './api';
import { socket, type SocketEvent } from './realtime';
import type { LoadStatus, Message, Person, Room } from './types';

/** People see the nickname a person chose for this room, or the mask if none. */
export function named(person: Person): Person {
  const nickname = person.nickname?.trim();
  return nickname ? { ...person, mask: nickname } : person;
}

export interface ChatState {
  room: Room | null;
  people: Person[];
  messages: Message[];
  typingUserIds: string[];
  status: LoadStatus;
  muted: boolean;
  replyTo: Message | null;
  setReplyTo: (m: Message | null) => void;
  send: (body: string, kind?: 'text' | 'sticker' | 'image') => Promise<boolean>;
  react: (messageId: string, emoji: string) => void;
  remove: (messageId: string) => Promise<void>;
  notifyTyping: () => void;
  reload: () => void;
}

export function useChat(roomId: string, meId: string, onRoomsDirty?: () => void): ChatState {
  const [room, setRoom] = useState<Room | null>(null);
  const [people, setPeople] = useState<Person[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [typingUserIds, setTyping] = useState<string[]>([]);
  const [status, setStatus] = useState<LoadStatus>('loading');
  const [muted, setMuted] = useState(false);
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [attempt, setAttempt] = useState(0);
  const typingSent = useRef(0);
  const meRef = useRef(meId);
  meRef.current = meId;

  const markRead = useCallback(() => {
    socket.read(roomId);
    api.read(roomId).then(() => onRoomsDirty?.()).catch(() => undefined);
  }, [roomId, onRoomsDirty]);

  useEffect(() => {
    if (!roomId) {
      setRoom(null);
      setPeople([]);
      setMessages([]);
      setTyping([]);
      setReplyTo(null);
      setStatus('loading');
      return;
    }
    let alive = true;
    setStatus('loading');
    setMessages([]);
    setReplyTo(null);
    setTyping([]);
    socket.subscribeRoom(roomId);

    Promise.all([api.room(roomId), api.messages(roomId)])
      .then(([detail, page]) => {
        if (!alive) return;
        setRoom(detail.room);
        setPeople(detail.people.map(named));
        setMessages(page.messages.map((m) => ({ ...m, fresh: false })));
        setMuted(detail.muted);
        setStatus('ready');
        markRead();
      })
      .catch(() => {
        if (alive) setStatus('error');
      });

    return () => {
      alive = false;
    };
  }, [roomId, attempt, markRead]);

  useEffect(() => {
    const handle = (event: SocketEvent) => {
      if (event.roomId && event.roomId !== roomId) {
        if (event.type === 'message' || event.type === 'join_request') onRoomsDirty?.();
        return;
      }
      switch (event.type) {
        case 'message': {
          const incoming = event.message as Message;
          const author = event.author as Person | undefined;
          if (author) {
            const shown = named(author);
            setPeople((current) =>
              current.some((p) => p.id === author.id)
                ? current.map((p) =>
                    p.id === author.id
                      ? { ...p, nickname: author.nickname, mask: shown.mask, online: p.online || author.online }
                      : p,
                  )
                : [...current, shown],
            );
          }
          setMessages((current) => {
            if (current.some((m) => m.id === incoming.id)) return current;
            const tempIndex = current.findIndex(
              (m) =>
                m.pending &&
                m.authorId === meRef.current &&
                m.body === incoming.body &&
                m.kind === incoming.kind,
            );
            if (tempIndex >= 0) {
              const next = [...current];
              next[tempIndex] = incoming;
              return next;
            }
            return [...current, { ...incoming, fresh: true }];
          });
          setTyping((current) => current.filter((id) => id !== author?.id));
          markRead();
          onRoomsDirty?.();
          break;
        }
        case 'system': {
          const incoming = event.message as Message;
          setMessages((current) =>
            current.some((m) => m.id === incoming.id)
              ? current
              : [...current, { ...incoming, fresh: false }],
          );
          break;
        }
        case 'reactions': {
          const messageId = event.messageId as string;
          const reactions = event.reactions as Message['reactions'];
          setMessages((current) =>
            current.map((m) => (m.id === messageId ? { ...m, reactions } : m)),
          );
          break;
        }
        case 'message_deleted': {
          const messageId = event.messageId as string;
          setMessages((current) => current.filter((m) => m.id !== messageId));
          break;
        }
        case 'typing': {
          const userId = event.userId as string;
          const active = Boolean(event.active);
          if (userId === meRef.current) return;
          setTyping((current) => {
            if (active) return current.includes(userId) ? current : [...current, userId];
            return current.filter((id) => id !== userId);
          });
          break;
        }
        case 'presence': {
          const userId = event.userId as string;
          const online = Boolean(event.online);
          setPeople((current) =>
            current.map((p) => (p.id === userId ? { ...p, online } : p)),
          );
          break;
        }
        case 'members_changed': {
          api.room(roomId).then((detail) => {
            setPeople(detail.people.map(named));
            setRoom(detail.room);
          }).catch(() => undefined);
          break;
        }
        case 'join_request':
        case 'join_approved':
          onRoomsDirty?.();
          break;
        default:
          break;
      }
    };
    return socket.on(handle);
  }, [roomId, markRead, onRoomsDirty]);

  const send = useCallback(
    async (body: string, kind: 'text' | 'sticker' | 'image' = 'text') => {
      const text = body.trim();
      if (!text || !room) return false;
      const parent = replyTo;
      setReplyTo(null);
      const optimistic: Message = {
        id: `tmp-${Date.now()}`,
        authorId: meRef.current,
        kind,
        body: text,
        sentAt: Date.now(),
        replyToId: parent?.id ?? null,
        reactions: [],
        pending: true,
        fresh: true,
      };
      setMessages((current) => [...current, optimistic]);
      try {
        const { message } = await api.send(room.id, {
          body: text,
          kind,
          replyToId: parent?.id ?? null,
        });
        setMessages((current) => current.map((m) => (m.id === optimistic.id ? message : m)));
        onRoomsDirty?.();
        return true;
      } catch {
        setMessages((current) => current.filter((m) => m.id !== optimistic.id));
        return false;
      }
    },
    [room, replyTo, onRoomsDirty],
  );

  const react = useCallback(
    (messageId: string, emoji: string) => {
      setMessages((current) =>
        current.map((m) => {
          if (m.id !== messageId) return m;
          const existing = m.reactions.find((r) => r.emoji === emoji);
          if (!existing) {
            return { ...m, reactions: [...m.reactions, { emoji, count: 1, mine: true }] };
          }
          const next = m.reactions
            .map((r) =>
              r.emoji === emoji
                ? { ...r, count: r.count + (r.mine ? -1 : 1), mine: !r.mine }
                : r,
            )
            .filter((r) => r.count > 0);
          return { ...m, reactions: next };
        }),
      );
      if (room) {
        api
          .react(room.id, messageId, emoji)
          .then(({ reactions }) =>
            setMessages((current) =>
              current.map((m) => (m.id === messageId ? { ...m, reactions } : m)),
            ),
          )
          .catch(() => undefined);
      }
    },
    [room],
  );

  const remove = useCallback(
    async (messageId: string) => {
      if (!room) return;
      setMessages((current) => current.filter((m) => m.id !== messageId));
      await api.removeMessage(room.id, messageId).catch(() => undefined);
    },
    [room],
  );

  const notifyTyping = useCallback(() => {
    const now = Date.now();
    if (!room || now - typingSent.current < 2200) return;
    typingSent.current = now;
    socket.typing(room.id, true);
    window.setTimeout(() => socket.typing(room.id, false), 2600);
  }, [room]);

  return useMemo(
    () => ({
      room,
      people,
      messages,
      typingUserIds,
      status,
      muted,
      replyTo,
      setReplyTo,
      send,
      react,
      remove,
      notifyTyping,
      reload: () => setAttempt((a) => a + 1),
    }),
    [room, people, messages, typingUserIds, status, muted, replyTo, send, react, remove, notifyTyping],
  );
}

export function useOnline(): boolean {
  const [online, setOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return online;
}
