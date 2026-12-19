import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Ban, Clock, Copy, Ellipsis, Flag, Image as ImageIcon, Plus, SmilePlus, Trash2, Reply } from 'lucide-react';
import { Avatar } from '../../components/ui/Avatar';
import { EmojiPopover } from './EmojiPicker';
import { cn } from '../../lib/cn';
import { copyText } from '../../lib/copy';
import { usePrefs } from '../../lib/prefs';
import type { Message, Person } from '../../lib/types';

const QUICK = ['😂', '🔥', '🫶', '👀'];

/* The small hearts that drift up with the big one on a double tap. */
const SMALL_HEARTS = [
  { x: 18, y: 40, dx: -26, size: 14, delay: 0.02 },
  { x: 30, y: 58, dx: -14, size: 9, delay: 0.12 },
  { x: 44, y: 30, dx: -6, size: 12, delay: 0.06 },
  { x: 56, y: 52, dx: 12, size: 10, delay: 0.16 },
  { x: 68, y: 36, dx: 24, size: 15, delay: 0.04 },
  { x: 76, y: 60, dx: 30, size: 8, delay: 0.2 },
];

const HEART_PATH =
  'M12 21s-7.5-4.9-9.6-9.2C.9 8.3 2.6 4.9 6 4.3c2.1-.4 4 .6 6 2.7 2-2.1 3.9-3.1 6-2.7 3.4.6 5.1 4 3.6 7.5C19.5 16.1 12 21 12 21z';

/** A message that holds only emoji plays its own small animation. */
const EMOJI_ONLY =
  /^(?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|\p{Regional_Indicator}|[\u200d\ufe0f\s]){1,16}$/u;
const isBigEmoji = (body: string) => EMOJI_ONLY.test(body.trim()) && /\p{Extended_Pictographic}/u.test(body);

const timeOf = (ts: number) =>
  new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' }).format(ts);

function useCoarsePointer() {
  const [coarse, setCoarse] = useState(false);
  useEffect(() => {
    setCoarse(window.matchMedia('(pointer: coarse)').matches);
  }, []);
  return coarse;
}

interface Props {
  message: Message;
  author?: Person;
  mine: boolean;
  grouped: boolean;
  /** True when no message from the same person follows inside the group window. */
  groupEnd: boolean;
  showTime: boolean;
  canModerate: boolean;
  replyTo?: { mask: string; snippet: string };
  onReact: (messageId: string, emoji: string) => void;
  onReply: (message: Message) => void;
  onDelete: (messageId: string) => void;
  onBlock: (author: Person) => void;
  onReport: (author: Person, messageId: string) => void;
  notify: (text: string) => void;
}

export function MessageBubble({
  message,
  author,
  mine,
  grouped,
  groupEnd,
  showTime,
  canModerate,
  replyTo,
  onReact,
  onReply,
  onDelete,
  onBlock,
  onReport,
  notify,
}: Props) {
  const reduced = useReducedMotion();
  const coarse = useCoarsePointer();
  const [prefs] = usePrefs();
  const [mediaShown, setMediaShown] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [allOpen, setAllOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuUp, setMenuUp] = useState(false);
  const [bursts, setBursts] = useState<Array<{ id: number; emoji: string }>>([]);
  const [hearts, setHearts] = useState<number[]>([]);
  const menuRef = useRef<HTMLDivElement>(null);
  /* A long press opens the emoji row. Two quick taps send a red heart. */
  const holdTimer = useRef<number | null>(null);
  const holdFired = useRef(false);
  const tapAt = useRef(0);
  const likeLock = useRef(0);

  useEffect(() => {
    if (!menuOpen) return;
    const onClick = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  /** Open the menu where it fits: above the button near the bottom of the screen. */
  function toggleMenu(button: HTMLElement) {
    if (menuOpen) {
      setMenuOpen(false);
      return;
    }
    const rect = button.getBoundingClientRect();
    const below = window.innerHeight - rect.bottom;
    const above = rect.top;
    setMenuUp(below < 260 && above > below);
    setMenuOpen(true);
  }

  useEffect(
    () => () => {
      if (holdTimer.current) window.clearTimeout(holdTimer.current);
    },
    [],
  );

  function startHold() {
    if (holdTimer.current) window.clearTimeout(holdTimer.current);
    holdFired.current = false;
    holdTimer.current = window.setTimeout(() => {
      holdFired.current = true;
      setPickerOpen(true);
    }, 420);
  }

  function endHold() {
    if (holdTimer.current) {
      window.clearTimeout(holdTimer.current);
      holdTimer.current = null;
    }
  }

  function sendHeart() {
    const now = Date.now();
    if (now < likeLock.current) return;
    likeLock.current = now + 900;
    const id = now + Math.random();
    setHearts((list) => [...list, id]);
    window.setTimeout(() => setHearts((list) => list.filter((item) => item !== id)), 2100);
    onReact(message.id, '❤️');
  }

  /** One tap waits for a second. Two quick taps give the heart. */
  function tap() {
    if (holdFired.current) {
      holdFired.current = false;
      return;
    }
    const now = Date.now();
    if (now - tapAt.current < 330) {
      tapAt.current = 0;
      sendHeart();
      return;
    }
    tapAt.current = now;
  }

  function react(emoji: string) {
    onReact(message.id, emoji);
    const id = Date.now() + Math.random();
    setBursts((list) => [...list, { id, emoji }]);
    window.setTimeout(() => setBursts((list) => list.filter((item) => item.id !== id)), 720);
    setPickerOpen(false);
  }

  async function copyMessage() {
    const ok = await copyText(message.body);
    notify(ok ? 'Copied.' : 'Could not copy this message.');
    setMenuOpen(false);
  }

  if (message.kind === 'system') {
    return (
      <p className="mx-auto max-w-[34rem] px-6 py-3 text-center text-[14px] leading-relaxed text-muted">
        {message.body}
      </p>
    );
  }

  const isSticker = message.kind === 'sticker';
  const isImage = message.kind === 'image';

  /* Close messages share one rounded block; far-apart ones get their own bar. */
  const first = !grouped;
  const last = groupEnd;
  const corners = cn(
    first ? 'rounded-t-[26px]' : 'rounded-t-[9px]',
    last ? 'rounded-b-[26px]' : 'rounded-b-[9px]',
  );
  const solid = isSticker || isImage;

  return (
    <div
      className={cn(
        'group flex gap-2 px-3 sm:px-5',
        mine ? 'flex-row-reverse' : 'flex-row',
        grouped ? 'mt-[3px]' : 'mt-5',
      )}
    >
      {!mine ? (
        grouped ? (
          <span className="w-8 shrink-0" aria-hidden />
        ) : (
          <Avatar
            mask={author?.mask ?? 'unknown'}
            color={author?.color ?? '#A3AEA9'}
            size={32}
            online={author?.online}
            className="mt-5"
          />
        )
      ) : null}

      <div className={cn('flex min-w-0 max-w-[86%] flex-col sm:max-w-[70%]', mine ? 'items-end' : 'items-start')}>
        {!grouped ? (
          <div className="mb-1 flex items-center gap-1.5 px-1">
            <span className="text-[14px] font-medium text-text">{mine ? 'you' : author?.mask}</span>
            {author?.role === 'moderator' ? (
              <span className="rounded-xs border border-line px-1 py-px text-[12px] leading-tight text-muted">
                mod
              </span>
            ) : null}
            {author?.role === 'creator' && !mine ? (
              <span className="rounded-xs border border-line px-1 py-px text-[12px] leading-tight text-muted">
                host
              </span>
            ) : null}
          </div>
        ) : null}

        <motion.div
          drag={coarse && !reduced ? 'x' : false}
          dragDirectionLock
          dragConstraints={{ left: 0, right: 96 }}
          dragElastic={0.35}
          dragSnapToOrigin
          onDragStart={endHold}
          onDragEnd={(_, info) => {
            endHold();
            if (info.offset.x > 48) onReply(message);
          }}
          onPointerDown={startHold}
          onPointerUp={endHold}
          onPointerLeave={endHold}
          onPointerCancel={endHold}
          onTap={tap}
          className="relative"
          style={{ touchAction: 'pan-y' }}
        >
          <div
            className={cn(
              'transition-[opacity,transform,border-radius] duration-300 ease-[cubic-bezier(.16,1,.3,1)]',
              solid ? 'overflow-hidden rounded-[26px] bg-transparent p-0' : cn(corners, 'px-3.5 py-2.5'),
              solid
                ? ''
                : mine
                  ? 'bg-accent text-accent-ink'
                  : 'bg-surface2 text-text',
              message.pending ? 'msg-sending scale-[0.985]' : 'scale-100 opacity-100',
            )}
          >
            {replyTo ? (
              <div
                className={cn(
                  'mb-1.5 border-l-2 pl-2 text-[14px] opacity-75',
                  isImage && 'mx-3 mt-2 rounded-xs bg-surface2 px-2 py-1',
                )}
                style={{ borderColor: 'currentColor' }}
              >
                <span className="font-medium">{replyTo.mask}</span>
                <span className="ml-1.5 line-clamp-1">{replyTo.snippet}</span>
              </div>
            ) : null}

            {isSticker ? (
              <span className="block select-none text-[60px] leading-none">{message.body}</span>
            ) : isImage ? (
              !prefs.autoMedia && !mediaShown ? (
                <button
                  type="button"
                  onClick={() => setMediaShown(true)}
                  className="flex items-center gap-2 rounded-lg border border-dashed border-line bg-surface2/70 px-4 py-3 text-[13px] text-muted transition-colors duration-150 hover:text-text"
                >
                  <ImageIcon size={15} strokeWidth={1.9} aria-hidden />
                  Tap to load picture
                </button>
              ) : (
                <img
                  src={message.body}
                  alt={`Picture from ${mine ? 'you' : (author?.mask ?? 'someone')}`}
                  loading="lazy"
                  className="max-h-72 w-auto max-w-full rounded-lg border border-line object-contain transition-transform duration-300 ease-[cubic-bezier(.16,1,.3,1)] hover:scale-[1.015]"
                />
              )
            ) : isBigEmoji(message.body) ? (
              <p className="emoji-big select-none">{message.body.trim()}</p>
            ) : (
              <p className="whitespace-pre-wrap break-words text-[17px] leading-snug">{message.body}</p>
            )}
          </div>

          {/* A double tap leaves a big red heart and a few small ones. */}
          <AnimatePresence>
            {hearts.map((heartId) => (
              <div
                key={heartId}
                aria-hidden
                className="pointer-events-none absolute inset-0 z-30 grid place-items-center overflow-visible"
              >
                <motion.span
                  initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.25, y: 12 }}
                  animate={
                    reduced
                      ? { opacity: [0, 1, 0] }
                      : {
                          opacity: [0, 1, 1, 0],
                          scale: [0.3, 1.25, 1.05, 0.9],
                          y: [12, -4, -12, -22],
                        }
                  }
                  transition={{ duration: 2, ease: 'easeInOut', times: [0, 0.22, 0.62, 1] }}
                  className="drop-shadow-[0_8px_20px_rgb(255_64_108/0.55)]"
                >
                  <svg viewBox="0 0 24 24" className="size-16" role="presentation">
                    <path d={HEART_PATH} fill="#ff4567" />
                  </svg>
                </motion.span>
                {SMALL_HEARTS.map((small, index) => (
                  <motion.span
                    key={index}
                    className="absolute text-[#ff4567]"
                    style={{ left: `${small.x}%`, top: `${small.y}%`, fontSize: small.size }}
                    initial={{ opacity: 0, scale: 0.4 }}
                    animate={{
                      opacity: [0, 0.5, 0],
                      scale: [0.5, 1, 0.72],
                      x: [0, small.dx],
                      y: [0, -74],
                    }}
                    transition={{
                      duration: 2,
                      ease: 'easeInOut',
                      delay: small.delay,
                      times: [0, 0.4, 1],
                    }}
                  >
                    ❤
                  </motion.span>
                ))}
              </div>
            ))}
          </AnimatePresence>

          <AnimatePresence>
            {bursts.map((burst) => (
              <motion.span
                key={burst.id}
                aria-hidden
                initial={{ opacity: 0, y: 6, scale: 0.4, rotate: -14 }}
                animate={{
                  opacity: [0, 1, 1, 0],
                  y: -46,
                  scale: [0.5, 1.35, 0.95],
                  rotate: [0, 10, -4],
                }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.72, ease: [0.22, 0.8, 0.3, 1] }}
                className="pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 text-3xl"
              >
                {burst.emoji}
              </motion.span>
            ))}
          </AnimatePresence>

          <AnimatePresence>
            {pickerOpen ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.92, y: 4 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                className={cn(
                  'absolute bottom-full z-20 mb-2 flex gap-0.5 rounded-md border border-line bg-surface p-1 shadow-[0_16px_36px_-20px_rgba(0,0,0,0.9)]',
                  mine ? 'right-0' : 'left-0',
                )}
              >
                {QUICK.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    aria-label={`React ${emoji}`}
                    onClick={() => react(emoji)}
                    className="jelly grid size-9 place-items-center rounded-xs text-xl hover:bg-surface2"
                  >
                    {emoji}
                  </button>
                ))}
                <button
                  type="button"
                  aria-label="More reactions"
                  onClick={() => {
                    setPickerOpen(false);
                    setAllOpen(true);
                  }}
                  className="jelly grid size-9 place-items-center rounded-xs text-muted hover:bg-surface2 hover:text-text"
                >
                  <Plus size={16} strokeWidth={2.2} />
                </button>
              </motion.div>
            ) : null}
          </AnimatePresence>

          <AnimatePresence>
            {menuOpen ? (
              <motion.div
                ref={menuRef}
                initial={{ opacity: 0, y: 4, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.14 }}
                className={cn(
                  'elev-3 absolute z-30 w-44 rounded-md border border-line bg-surface p-1',
                  menuUp ? 'bottom-full mb-1' : 'top-full mt-1',
                  mine ? 'right-0' : 'left-0',
                )}
              >
                <button
                  type="button"
                  onClick={() => {
                    onReply(message);
                    setMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-sm px-2.5 py-2 text-left text-[16px] text-text transition-colors duration-150 hover:bg-surface2"
                >
                  <Reply size={15} strokeWidth={1.9} className="text-muted" />
                  Reply
                </button>
                {message.kind === 'text' ? (
                  <button
                    type="button"
                    onClick={copyMessage}
                    className="flex w-full items-center gap-2.5 rounded-sm px-2.5 py-2 text-left text-[16px] text-text transition-colors duration-150 hover:bg-surface2"
                  >
                    <Copy size={15} strokeWidth={1.9} className="text-muted" />
                    Copy text
                  </button>
                ) : null}
                {mine || canModerate ? (
                  <button
                    type="button"
                    onClick={() => {
                      onDelete(message.id);
                      setMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-sm px-2.5 py-2 text-left text-[16px] text-alert transition-colors duration-150 hover:bg-surface2"
                  >
                    <Trash2 size={15} strokeWidth={1.9} />
                    Delete
                  </button>
                ) : null}
                {!mine && author ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        onReport(author, message.id);
                        setMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-sm px-2.5 py-2 text-left text-[16px] text-text transition-colors duration-150 hover:bg-surface2"
                    >
                      <Flag size={15} strokeWidth={1.9} className="text-muted" />
                      Report
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onBlock(author);
                        setMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-sm px-2.5 py-2 text-left text-[16px] text-text transition-colors duration-150 hover:bg-surface2"
                    >
                      <Ban size={15} strokeWidth={1.9} className="text-muted" />
                      Block this mask
                    </button>
                  </>
                ) : null}
              </motion.div>
            ) : null}
          </AnimatePresence>

          <div
            className={cn(
              'absolute top-1/2 hidden -translate-y-1/2 items-center gap-0.5 sm:flex',
              'sm:pointer-events-none sm:opacity-0 sm:group-hover:pointer-events-auto sm:group-hover:opacity-100 sm:focus-within:pointer-events-auto sm:focus-within:opacity-100',
              mine ? 'right-full mr-1 flex-row-reverse' : 'left-full ml-1',
            )}
          >
            <button
              type="button"
              aria-label="Add a reaction"
              onClick={() => setPickerOpen((v) => !v)}
              className="jelly text-muted transition-colors duration-150 hover:text-text"
            >
              <span className="grid size-8 place-items-center rounded-full border border-line bg-surface">
                <SmilePlus size={15} strokeWidth={1.9} />
              </span>
            </button>
            <button
              type="button"
              aria-label="More actions"
              aria-expanded={menuOpen}
              onClick={(event) => toggleMenu(event.currentTarget)}
              className="jelly text-muted transition-colors duration-150 hover:text-text"
            >
              <span className="grid size-8 place-items-center rounded-full border border-line bg-surface">
                <Ellipsis size={15} strokeWidth={1.9} />
              </span>
            </button>
          </div>
        </motion.div>

        {message.reactions.length > 0 ? (
          <div className={cn('mt-1 flex flex-wrap gap-1', mine ? 'justify-end' : 'justify-start')}>
            {message.reactions.map((reaction) => (
              <button
                key={reaction.emoji}
                type="button"
                onClick={() => react(reaction.emoji)}
                aria-label={`${reaction.emoji} ${reaction.count}, ${reaction.mine ? 'remove yours' : 'add yours'}`}
                aria-pressed={reaction.mine}
                className={cn(
                  'jelly flex h-7 items-center gap-1 rounded-full border px-2 text-[14px]',
                  reaction.mine
                    ? 'border-accent bg-surface2 text-text'
                    : 'border-line bg-surface text-muted hover:text-text',
                )}
              >
                <span
                  key={`${reaction.emoji}-${reaction.mine}`}
                  className="anim-react text-[16px] leading-none"
                >
                  {reaction.emoji}
                </span>
                <motion.span
                  key={reaction.count}
                  initial={reduced ? false : { scale: 0.7, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 520, damping: 26 }}
                  className="tabular-nums"
                >
                  {reaction.count}
                </motion.span>
              </button>
            ))}
          </div>
        ) : null}

        <div className={cn('mt-1 flex items-center gap-1.5 px-1', mine ? 'flex-row-reverse' : 'flex-row')}>
          {showTime ? (
            <time
              dateTime={new Date(message.sentAt).toISOString()}
              className="flex items-center gap-1 text-[13px] text-muted"
            >
              {message.pending ? (
                <>
                  <Clock size={11} strokeWidth={2} aria-hidden />
                  <span className="sr-only">Sending.</span>
                </>
              ) : null}
              {timeOf(message.sentAt)}
            </time>
          ) : null}
          <span className="flex items-center gap-0.5 sm:hidden">
            <button
              type="button"
              aria-label="React to this message"
              onClick={() => setPickerOpen((v) => !v)}
              className="jelly grid size-8 place-items-center rounded-full text-muted active:bg-surface2"
            >
              <SmilePlus size={14} strokeWidth={2} />
            </button>
            <button
              type="button"
              aria-label="More actions"
              aria-expanded={menuOpen}
              onClick={(event) => toggleMenu(event.currentTarget)}
              className="jelly grid size-8 place-items-center rounded-full text-muted active:bg-surface2"
            >
              <Ellipsis size={14} strokeWidth={2} />
            </button>
          </span>
        </div>
      </div>

      <EmojiPopover open={allOpen} onClose={() => setAllOpen(false)} onPick={(emoji) => react(emoji)} />
    </div>
  );
}
