import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Clock,
  Coffee,
  Flag,
  Hand,
  Lightbulb,
  PawPrint,
  Plane,
  Search,
  Shapes,
  Smile,
  Trophy,
  X,
} from 'lucide-react';
import { cn } from '../../lib/cn';
import {
  loadEmojiGroups,
  pushRecent,
  readRecent,
  searchEmojis,
  type EmojiEntry,
  type EmojiGroup,
} from '../../lib/emoji';

const GROUP_ICONS: Record<string, typeof Smile> = {
  smileys_emotion: Smile,
  people_body: Hand,
  animals_nature: PawPrint,
  food_drink: Coffee,
  travel_places: Plane,
  activities: Trophy,
  objects: Lightbulb,
  symbols: Shapes,
  flags: Flag,
};

interface PickerProps {
  onPick: (emoji: string) => void;
  onClose?: () => void;
  className?: string;
}

export function EmojiPicker({ onPick, onClose, className }: PickerProps) {
  const reduced = useReducedMotion();
  const [groups, setGroups] = useState<EmojiGroup[] | null>(null);
  const [recent, setRecent] = useState<string[]>(() => readRecent());
  const [active, setActive] = useState<string>(() =>
    readRecent().length >= 12 ? 'recent' : 'smileys_emotion',
  );
  const [query, setQuery] = useState('');
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let alive = true;
    loadEmojiGroups().then((loaded) => {
      if (alive) setGroups(loaded);
    });
    return () => {
      alive = false;
    };
  }, []);

  const results = useMemo(
    () => (groups && query.trim() ? searchEmojis(groups, query) : []),
    [groups, query],
  );

  const shown: EmojiEntry[] = useMemo(() => {
    if (!groups) return [];
    if (query.trim()) return results;
    if (active === 'recent') {
      return recent.map((emoji) => ({
        emoji,
        name: emoji,
        slug: emoji,
        skin: false,
      }));
    }
    return groups.find((group) => group.slug === active)?.emojis ?? [];
  }, [groups, query, results, active, recent]);

  function pick(emoji: string) {
    onPick(emoji);
    setRecent(pushRecent(emoji));
  }

  return (
    <div className={cn('flex min-h-0 flex-col', className)}>
      <div className="flex shrink-0 items-center gap-2 border-b border-line px-3 py-2">
        <Search size={16} strokeWidth={2} className="shrink-0 text-muted" aria-hidden />
        <label className="sr-only" htmlFor="emoji-search">
          Search emojis
        </label>
        <input
          id="emoji-search"
          ref={input}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search emojis"
          autoComplete="off"
          className="h-9 w-full min-w-0 bg-transparent text-[16px] text-text placeholder:text-muted focus:outline-none"
        />
        {query ? (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              input.current?.focus();
            }}
            aria-label="Clear search"
            className="grid size-8 shrink-0 place-items-center rounded-full text-muted transition-colors duration-150 hover:bg-surface2 hover:text-text"
          >
            <X size={15} strokeWidth={2} />
          </button>
        ) : null}
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close emoji picker"
            className="grid size-8 shrink-0 place-items-center rounded-full text-muted transition-colors duration-150 hover:bg-surface2 hover:text-text"
          >
            <X size={16} strokeWidth={2} />
          </button>
        ) : null}
      </div>

      {!query ? (
        <div
          role="tablist"
          aria-label="Emoji groups"
          className="scroll-thin flex shrink-0 items-center gap-0.5 overflow-x-auto border-b border-line px-2 py-1.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={active === 'recent'}
            aria-label="Recently used"
            onClick={() => setActive('recent')}
            className={cn(
              'grid size-9 shrink-0 place-items-center rounded-sm transition-colors duration-150',
              active === 'recent'
                ? 'bg-surface2 text-text'
                : 'text-muted hover:bg-surface2/60 hover:text-text',
            )}
          >
            <Clock size={17} strokeWidth={1.9} />
          </button>
          {(groups ?? []).map((group) => {
            const Icon = GROUP_ICONS[group.slug] ?? Smile;
            const selected = active === group.slug;
            return (
              <button
                key={group.slug}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-label={group.name}
                title={group.name}
                onClick={() => setActive(group.slug)}
                className={cn(
                  'grid size-9 shrink-0 place-items-center rounded-sm transition-colors duration-150',
                  selected
                    ? 'bg-surface2 text-text'
                    : 'text-muted hover:bg-surface2/60 hover:text-text',
                )}
              >
                <Icon size={17} strokeWidth={1.9} />
              </button>
            );
          })}
        </div>
      ) : null}

      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 py-2">
        {!groups ? (
          <div className="flex flex-wrap gap-0.5" aria-hidden>
            {Array.from({ length: 60 }).map((_, index) => (
              <div
                key={index}
                className="size-10 animate-pulse rounded-sm bg-surface2"
                style={{ animationDelay: `${index * 10}ms` }}
              />
            ))}
          </div>
        ) : null}

        {groups && shown.length === 0 && !query ? (
          <p className="px-2 py-8 text-center text-[16px] text-muted">
            No emoji used yet. Pick one and it lands here.
          </p>
        ) : null}

        {groups && shown.length === 0 && query ? (
          <p className="px-2 py-8 text-center text-[16px] text-muted">
            Nothing matches “{query}”.
          </p>
        ) : null}

        {shown.length > 0 ? (
          <div
            role="listbox"
            aria-label={query ? 'Search results' : 'Emojis'}
            className="flex flex-wrap gap-0.5"
          >
            {shown.map((entry, index) => (
              <motion.button
                key={`${entry.emoji}-${index}`}
                type="button"
                role="option"
                aria-selected={false}
                aria-label={entry.name}
                title={entry.name}
                onClick={() => pick(entry.emoji)}
                initial={reduced ? false : { opacity: 0, scale: 0.86 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{
                  delay: reduced ? 0 : Math.min(index * 0.004, 0.14),
                  duration: 0.16,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="grid size-10 shrink-0 place-items-center rounded-sm text-[26px] leading-none transition-colors duration-100 hover:bg-surface2 focus-visible:bg-surface2 active:scale-[0.97]"
              >
                {entry.emoji}
              </motion.button>
            ))}
          </div>
        ) : null}
      </div>

      <div className="flex shrink-0 items-center justify-between border-t border-line px-3 py-1.5 text-[13px] text-muted">
        <span>{query ? `${results.length} found` : `${shown.length} shown`}</span>
        <span>1,914 emojis</span>
      </div>
    </div>
  );
}

export function EmojiPopover({
  open,
  onClose,
  onPick,
  label = 'Pick a reaction',
}: {
  open: boolean;
  onClose: () => void;
  onPick: (emoji: string) => void;
  label?: string;
}) {
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open ? (
        <div className="fixed inset-0 z-40 flex items-end justify-center p-3 sm:items-center">
          <motion.div
            className="absolute inset-0 bg-black/55"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={label}
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.97 }}
            animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 360, damping: 32 }}
            className="elev-3 relative flex h-[420px] w-full max-w-sm flex-col overflow-hidden rounded-lg border border-line bg-surface"
          >
            <EmojiPicker
              onPick={(emoji) => {
                onPick(emoji);
                onClose();
              }}
              onClose={onClose}
            />
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}
