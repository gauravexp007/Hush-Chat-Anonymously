import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowDown, MessagesSquare, RefreshCw } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { TypingDots } from './TypingDots';
import { MessageBubble } from './MessageBubble';
import type { LoadStatus, Message, Person } from '../../lib/types';
import { wallpaperById, type WallpaperId } from '../../lib/wallpaper';
import { cn } from '../../lib/cn';

const GROUP_WINDOW = 3 * 60_000;

function dayKey(ts: number) {
  return new Date(ts).toDateString();
}

function dayLabel(ts: number) {
  const date = new Date(ts);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return 'Today';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(ts);
}

function Skeletons() {
  return (
    <div className="flex flex-col gap-4 px-3 pt-2 sm:px-5" aria-hidden>
      {[
        [62, 78],
        [40, 54],
        [72, 66, 38],
      ].map((group, groupIndex) => (
        <div key={groupIndex} className="flex gap-2">
          <div className="size-8 shrink-0 animate-pulse rounded-full bg-surface2" />
          <div className="flex flex-col gap-1.5">
            {group.map((width, index) => (
              <div
                key={index}
                className="h-9 animate-pulse rounded-lg bg-surface2"
                style={{ width, animationDelay: `${(groupIndex * 3 + index) * 60}ms` }}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

interface Props {
  messages: Message[];
  peopleById: Record<string, Person>;
  meId: string;
  typingUserIds: string[];
  status: LoadStatus;
  wallpaper: WallpaperId;
  highlightIds: string[];
  searchQuery: string;
  canModerate?: boolean;
  onReact: (messageId: string, emoji: string) => void;
  onReply: (message: Message) => void;
  onRetry: () => void;
  notify: (text: string) => void;
  onBlock: (person: Person) => void;
  onReport: (person: Person, messageId: string) => void;
  onDelete: (messageId: string) => void;
}

export function MessageList({
  messages,
  peopleById,
  meId,
  typingUserIds,
  status,
  wallpaper,
  highlightIds,
  searchQuery,
  canModerate = false,
  onReact,
  onReply,
  onRetry,
  notify,
  onBlock,
  onReport,
  onDelete,
}: Props) {
  const reduced = useReducedMotion();
  const end = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const [away, setAway] = useState(false);

  const searching = searchQuery.trim().length > 0;
  const shown = useMemo(
    () => (searching ? messages.filter((message) => highlightIds.includes(message.id)) : messages),
    [messages, highlightIds, searching],
  );

  useEffect(() => {
    if (status !== 'ready' || searching) return;
    end.current?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'end' });
  }, [messages.length, typingUserIds.length, status, reduced, searching]);

  const rows = useMemo(() => {
    return shown.map((message, index) => {
      const previous = shown[index - 1];
      const next = shown[index + 1];
      const grouped =
        !!previous &&
        previous.kind !== 'system' &&
        message.kind !== 'system' &&
        previous.authorId === message.authorId &&
        message.sentAt - previous.sentAt < GROUP_WINDOW;
      const nextGrouped =
        !!next &&
        next.kind !== 'system' &&
        message.kind !== 'system' &&
        next.authorId === message.authorId &&
        next.sentAt - message.sentAt < GROUP_WINDOW;
      const showTime =
        !next || next.authorId !== message.authorId || next.sentAt - message.sentAt > GROUP_WINDOW;
      const showDay = !previous || dayKey(previous.sentAt) !== dayKey(message.sentAt);

      const parent = message.replyToId
        ? messages.find((candidate) => candidate.id === message.replyToId)
        : undefined;

      return {
        message,
        grouped,
        groupEnd: !nextGrouped,
        showTime,
        showDay,
        replyTo: parent
          ? {
              mask: peopleById[parent.authorId ?? '']?.mask ?? 'someone',
              snippet: parent.kind === 'image' ? 'a picture' : parent.kind === 'sticker' ? 'a sticker' : parent.body,
            }
          : undefined,
      };
    });
  }, [shown, messages, peopleById]);

  const typingName = typingUserIds.length
    ? (peopleById[typingUserIds[0]]?.mask ?? 'someone')
    : '';

  const last = messages[messages.length - 1];
  const wall = wallpaperById(wallpaper);
  const tinted = wall.id !== 'plain';

  return (
    <div className="relative min-h-0 flex-1">
      {tinted ? (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundColor: wall.base,
            backgroundImage: wall.css,
            backgroundSize: wall.size,
            opacity: wall.wash ? 1 : 0.55,
          }}
        >
          {wall.wash ? <span className="wall-veil absolute inset-0" /> : null}
        </div>
      ) : null}
      <div
        ref={scroller}
        onScroll={() => {
          const el = scroller.current;
          if (!el) return;
          setAway(el.scrollHeight - el.scrollTop - el.clientHeight > 280);
        }}
        className="scroll-thin relative h-full overflow-y-auto overscroll-contain"
      >
        <div
          className={cn(
            'mx-auto w-full max-w-[880px] pb-4',
            searching ? 'pt-[144px]' : 'pt-[86px]',
          )}
        >
          {status === 'loading' ? <Skeletons /> : null}

          {status === 'error' ? (
            <div className="mx-auto mt-16 max-w-sm px-6 text-center">
              <h2 className="display text-xl font-semibold">This room did not load</h2>
              <p className="mt-1 text-[16px] text-muted">
                The connection dropped. Your draft is still here. Try again.
              </p>
              <Button variant="quiet" className="mt-4" onClick={onRetry}>
                <RefreshCw size={16} strokeWidth={2} />
                Try again
              </Button>
            </div>
          ) : null}

          {status === 'ready' && messages.length === 0 ? (
            <div className="mx-auto mt-14 max-w-xs px-6 text-center">
              <div
                aria-hidden
                className="mx-auto mb-4 grid size-14 place-items-center rounded-full border border-line bg-surface text-muted"
              >
                <MessagesSquare size={22} strokeWidth={1.6} />
              </div>
              <h2 className="display text-xl font-semibold leading-tight">Quiet in here</h2>
              <p className="mt-1 text-[16px] text-muted">
                Nobody has said anything yet. The first message sets the tone.
              </p>
            </div>
          ) : null}

          {status === 'ready' && searching ? (
            <p className="mx-auto max-w-[40rem] px-4 pt-4 text-center text-[13px] text-muted">
              Showing matches only. Clear the search to see the room again.
            </p>
          ) : null}

          {status === 'ready' && searching && shown.length === 0 ? (
            <p className="mx-auto mt-12 max-w-xs px-6 text-center text-[16px] text-muted">
              Nothing matches that word in this room.
            </p>
          ) : null}

          <div aria-live="polite" className="sr-only">
            {last && last.authorId ? `${peopleById[last.authorId]?.mask ?? 'someone'}: ${last.body}` : ''}
          </div>

          {rows.map((row) => (
            <div key={row.message.id}>
              {row.showDay ? (
                <div className="flex items-center gap-3 px-4 pb-1 pt-5 sm:px-6">
                  <span className="h-px flex-1 bg-line" aria-hidden />
                  <span
                    className={
                      tinted
                        ? 'shrink-0 rounded-full bg-bg/60 px-2 py-0.5 text-[13px] font-medium text-muted'
                        : 'shrink-0 text-[13px] font-medium text-muted'
                    }
                  >
                    {dayLabel(row.message.sentAt)}
                  </span>
                  <span className="h-px flex-1 bg-line" aria-hidden />
                </div>
              ) : null}

              <motion.div
                initial={
                  row.message.fresh && !reduced
                    ? {
                        opacity: 0,
                        y: 12,
                        x: row.message.authorId === meId ? 14 : -14,
                        scale: 0.97,
                      }
                    : false
                }
                animate={{ opacity: 1, y: 0, x: 0, scale: 1 }}
                transition={{ type: 'spring', stiffness: 320, damping: 30, mass: 0.9 }}
              >
                <MessageBubble
                  message={row.message}
                  author={row.message.authorId ? peopleById[row.message.authorId] : undefined}
                  mine={row.message.authorId === meId}
                  grouped={row.grouped}
                  groupEnd={row.groupEnd}
                  showTime={row.showTime}
                  canModerate={canModerate}
                  replyTo={row.replyTo}
                  onReact={onReact}
                  onReply={onReply}
                  onDelete={onDelete}
                  onBlock={onBlock}
                  onReport={onReport}
                  notify={notify}
                />
              </motion.div>
            </div>
          ))}

          <AnimatePresence initial={false}>
            {status === 'ready' && typingName && !searching ? (
              <motion.div
                key="typing"
                initial={reduced ? { opacity: 0 } : { opacity: 0, y: 6, height: 0 }}
                animate={{ opacity: 1, y: 0, height: 'auto' }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, y: -4, height: 0 }}
                transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                className="overflow-hidden"
              >
                <div className="mt-3">
                  <TypingDots mask={typingName} />
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>

          <div ref={end} className="h-1" />
        </div>
      </div>

      {away ? (
        <button
          type="button"
          onClick={() => end.current?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' })}
          className="elev-2 absolute bottom-4 right-4 flex h-10 items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 text-[14px] font-medium text-text transition-transform duration-150 active:scale-[0.98]"
        >
          <ArrowDown size={15} strokeWidth={2.2} />
          Latest
        </button>
      ) : null}
    </div>
  );
}
