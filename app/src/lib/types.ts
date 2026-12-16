/** Shapes shared with the API. One place to keep the client honest. */

export type ThemeName = 'midnight' | 'neon' | 'forest' | 'pastel' | 'retro' | 'daylight';

export type Role = 'creator' | 'moderator' | 'member';

export interface Person {
  id: string;
  /** Mask shown to others: a word pair, never the username. */
  mask: string;
  /** The name this person chose for this room. Empty means show the mask. */
  nickname?: string;
  color: string;
  role: Role;
  online: boolean;
}

export interface SessionUser {
  id: string;
  username: string;
  email: string | null;
  /** Set when the account was made with a phone number. */
  phone?: string | null;
  mask: string;
  color: string;
  theme: ThemeName;
  wallpaper: string;
  /** Default nickname for rooms. Empty means use the username. */
  nickname?: string;
  /** "default" uses the nickname above; "ask" asks on every room entry. */
  nicknameMode?: 'default' | 'ask';
  /** False when the account was made with Google and has no password yet. */
  hasPassword?: boolean;
}

export type MessageKind = 'text' | 'sticker' | 'image' | 'system';

export interface Reaction {
  emoji: string;
  count: number;
  mine: boolean;
}

export interface Message {
  id: string;
  authorId: string | null;
  kind: MessageKind;
  body: string;
  sentAt: number;
  replyToId?: string | null;
  reactions: Reaction[];
  pending?: boolean;
  /** True only for messages that arrive after the thread loads. History never animates. */
  fresh?: boolean;
}

export interface Room {
  id: string;
  name: string;
  kind: 'room' | 'club';
  /** Temporary rooms are never saved to the cloud database. */
  lifetime: 'permanent' | 'temporary';
  code: string | null;
  topic: string;
  memberCount: number;
  unread: number;
  lastLine: string;
  lastAt: number;
  role: Role;
  status: 'active' | 'pending' | 'banned';
  /** The name you chose for this room. Empty means you have not chosen yet. */
  nickname?: string;
}

export interface Thread {
  room: Room;
  messages: Message[];
  people: Person[];
  typingUserIds: string[];
  muted?: boolean;
}

export type LoadStatus = 'loading' | 'ready' | 'error';
