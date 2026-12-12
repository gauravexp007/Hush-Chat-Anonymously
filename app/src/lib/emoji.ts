/**
 * Full Unicode emoji set (RGI, 1900+ characters) from `unicode-emoji-json`.
 * The JSON is loaded on demand so it stays out of the first bundle.
 */

export interface EmojiEntry {
  emoji: string;
  name: string;
  slug: string;
  skin: boolean;
}

export interface EmojiGroup {
  name: string;
  slug: string;
  emojis: EmojiEntry[];
}

interface RawGroup {
  name: string;
  slug: string;
  emojis: Array<{
    emoji: string;
    name: string;
    slug: string;
    skin_tone_support: boolean;
  }>;
}

let cache: EmojiGroup[] | null = null;
let pending: Promise<EmojiGroup[]> | null = null;

export function loadEmojiGroups(): Promise<EmojiGroup[]> {
  if (cache) return Promise.resolve(cache);
  if (!pending) {
    pending = import('unicode-emoji-json/data-by-group.json').then((module) => {
      const raw = ((module as unknown as { default?: RawGroup[] }).default ??
        (module as unknown as RawGroup[])) as RawGroup[];
      cache = raw.map((group) => ({
        name: group.name,
        slug: group.slug,
        emojis: group.emojis.map((entry) => ({
          emoji: entry.emoji,
          name: entry.name,
          slug: entry.slug,
          skin: entry.skin_tone_support,
        })),
      }));
      return cache;
    });
  }
  return pending;
}

export function searchEmojis(groups: EmojiGroup[], query: string, limit = 120): EmojiEntry[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return [];
  const words = needle.split(/\s+/);
  const hits: EmojiEntry[] = [];
  for (const group of groups) {
    for (const entry of group.emojis) {
      const haystack = `${entry.name} ${entry.slug.replace(/_/g, ' ')}`;
      if (words.every((word) => haystack.includes(word))) {
        hits.push(entry);
        if (hits.length >= limit) return hits;
      }
    }
  }
  return hits;
}

const RECENT_KEY = 'ic-emoji-recent';
const RECENT_MAX = 24;

export function readRecent(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

export function pushRecent(emoji: string): string[] {
  const next = [emoji, ...readRecent().filter((item) => item !== emoji)].slice(0, RECENT_MAX);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    /* storage full or blocked: recents are a nicety, not a requirement */
  }
  return next;
}
