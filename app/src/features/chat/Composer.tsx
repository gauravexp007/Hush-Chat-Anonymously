import { useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowUp, ImagePlus, Loader2, Pencil, Smile, Sticker, X } from 'lucide-react';
import { IconButton } from '../../components/ui/IconButton';
import { EmojiPicker } from './EmojiPicker';
import { StickerSheet } from './MediaPickers';
import { api } from '../../lib/api';
import { cn } from '../../lib/cn';
import type { Message } from '../../lib/types';

/** One tap sends one of these. They land as their own animated message. */
const QUICK_EMOJI = ['😂', '🔥', '🫶', '👀', '✨'];

interface Props {  onSend: (body: string, kind?: 'text' | 'sticker' | 'image') => Promise<boolean>;
  onTyping: () => void;
  replyTo: Message | null;
  onCancelReply: () => void;
  onDraw: () => void;
  notify: (text: string) => void;
  disabled?: boolean;
  muted?: boolean;
  replyToMask?: string;
}

export function Composer({
  onSend,
  onTyping,
  replyTo,
  onCancelReply,
  onDraw,
  notify,
  disabled,
  muted,
  replyToMask,
}: Props) {
  const [value, setValue] = useState('');
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [stickersOpen, setStickersOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const reduced = useReducedMotion();

  const canSend = value.trim().length > 0 && !disabled;

  function resize() {
    const el = area.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }

  function insert(emoji: string) {
    const el = area.current;
    if (!el) {
      setValue((current) => `${current}${emoji}`);
      return;
    }
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const next = `${value.slice(0, start)}${emoji}${value.slice(end)}`;
    setValue(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + emoji.length, start + emoji.length);
      resize();
    });
  }

  async function submit() {
    if (!canSend) return;
    setEmojiOpen(false);
    setStickersOpen(false);
    const ok = await onSend(value);
    if (!ok) {
      notify('That message did not send. Check the connection.');
      return;
    }
    setValue('');
    if (area.current) {
      area.current.style.height = 'auto';
      area.current.focus();
    }
  }

  async function sendWith(kind: 'sticker' | 'image', body: string) {    const ok = await onSend(body, kind);
    if (!ok) notify('That did not send. Check the connection.');
    else setStickersOpen(false);
  }

  async function quickSend(emoji: string) {
    if (disabled) {
      notify(muted ? 'You are muted in this room.' : 'Offline. Sending is paused.');
      return;
    }
    setEmojiOpen(false);
    setStickersOpen(false);
    const ok = await onSend(emoji);
    if (!ok) notify('That emoji did not send. Check the connection.');
  }

  async function pickFile(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      notify('Choose a picture file.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      notify('Keep pictures under 4 MB.');
      return;
    }
    setUploading(true);
    try {
      const { url } = await api.upload(file, file.name);
      await sendWith('image', url);
    } catch {
      notify('The picture did not upload.');
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  }

  return (
    <div className="shrink-0 px-2 pb-[max(10px,env(safe-area-inset-bottom))] pt-1 sm:px-3">
      <AnimatePresence initial={false}>
        {replyTo ? (
          <motion.div
            initial={reduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden"
          >
            <div className="mx-auto mb-2 flex w-full max-w-[880px] items-start gap-2 rounded-[22px] border border-line/60 bg-surface/85 px-3 py-2 shadow-[0_10px_24px_-20px_rgb(var(--shadow-ink)/0.8)] backdrop-blur-md sm:px-4">
              <div className="min-w-0 flex-1 border-l-2 border-accent pl-2.5">
                <p className="text-xs font-medium text-text">
                  Replying to {replyToMask ?? 'someone'}
                </p>
                <p className="line-clamp-1 text-xs text-muted">
                  {replyTo.kind === 'image' ? 'a picture' : replyTo.body}
                </p>
              </div>
              <IconButton label="Cancel reply" onClick={onCancelReply} className="size-8">
                <X size={16} strokeWidth={2} />
              </IconButton>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <AnimatePresence initial={false}>
        {emojiOpen ? (
          <motion.div
            initial={reduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden"
          >
            <div className="mx-auto mb-2 w-full max-w-[880px] overflow-hidden rounded-[24px] border border-line/60 bg-surface/90 backdrop-blur-md">
              <EmojiPicker
                onPick={insert}
                onClose={() => setEmojiOpen(false)}
                className="h-[280px] sm:h-[300px]"
              />
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <StickerSheet
        open={stickersOpen}
        onPick={(sticker) => void sendWith('sticker', sticker)}
        onClose={() => setStickersOpen(false)}
      />

      <div className="mx-auto flex w-full max-w-[880px] items-center gap-1.5 overflow-x-auto px-1 pb-1.5 pt-1">
        <span className="luxe-label mr-1 hidden shrink-0 rounded-full border border-line/60 bg-surface2/50 px-2.5 py-1 sm:inline">
          One tap
        </span>
        {QUICK_EMOJI.map((emoji) => (
          <button
            key={emoji}
            type="button"
            onClick={() => void quickSend(emoji)}
            aria-label={`Send ${emoji}`}
            className="emoji-chip grid size-9 shrink-0 place-items-center rounded-full border border-line bg-surface2/70 text-lg leading-none"
          >
            {emoji}
          </button>
        ))}
      </div>

      <form
        className="mx-auto flex w-full max-w-[880px] items-end gap-1 rounded-[28px] border border-line/60 bg-surface/85 p-1.5 shadow-[0_14px_34px_-24px_rgb(var(--shadow-ink)/0.9)] backdrop-blur-md"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <div className="flex items-center">
          <IconButton
            label="Emojis"
            aria-expanded={emojiOpen}
            onClick={() => {
              setEmojiOpen((v) => !v);
              setStickersOpen(false);
            }}
            className={emojiOpen ? 'bg-surface2 text-text' : undefined}
          >
            <Smile size={20} strokeWidth={1.8} />
          </IconButton>
          <span className="hidden items-center sm:flex">
            <IconButton
              label="Stickers"
              aria-expanded={stickersOpen}
              onClick={() => {
                setStickersOpen((v) => !v);
                setEmojiOpen(false);
              }}
              className={stickersOpen ? 'bg-surface2 text-text' : undefined}
            >
              <Sticker size={20} strokeWidth={1.8} />
            </IconButton>
            <IconButton
              label="Send a picture"
              onClick={() => fileInput.current?.click()}
              disabled={uploading}
            >
              {uploading ? (
                <Loader2 size={20} strokeWidth={1.8} className="animate-spin" />
              ) : (
                <ImagePlus size={20} strokeWidth={1.8} />
              )}
            </IconButton>
            <IconButton label="Draw" onClick={onDraw}>
              <Pencil size={20} strokeWidth={1.8} />
            </IconButton>
          </span>
        </div>

        <input
          ref={fileInput}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="hidden"
          onChange={(event) => void pickFile(event.target.files?.[0])}
        />

        <label className="sr-only" htmlFor="composer">
          Message
        </label>
        <textarea
          id="composer"
          ref={area}
          rows={1}
          value={value}
          disabled={disabled}
          placeholder={
            muted ? 'You are muted in this room.' : disabled ? 'Offline. Sending is paused.' : 'Say something…'
          }
          onChange={(event) => {
            setValue(event.target.value);
            resize();
            onTyping();
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault();
              void submit();
            }
          }}
          className="scroll-thin max-h-[120px] min-h-10 flex-1 resize-none rounded-[22px] border border-line/60 bg-surface2 px-4 py-2 text-[15px] leading-[22px] text-text transition-[box-shadow,background-color,border-color] duration-300 ease-[cubic-bezier(.16,1,.3,1)] placeholder:text-muted focus-visible:border-accent/60 focus-visible:outline-offset-0 disabled:cursor-not-allowed"
        />

        <button
          type="submit"
          aria-label="Send message"
          disabled={!canSend}
          className={cn(
            'grid size-11 shrink-0 place-items-center rounded-full transition-[transform,background-color,color,opacity,box-shadow] duration-300 ease-[cubic-bezier(.16,1,.3,1)] hover:shadow-[0_10px_24px_-14px_color-mix(in_srgb,var(--accent)_60%,transparent)] active:scale-90',
            canSend ? 'bg-accent text-accent-ink' : 'bg-surface2 text-muted opacity-60',
          )}
        >
          <motion.span
            key={canSend ? 'ready' : 'idle'}
            initial={reduced ? false : { scale: 0.7, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 420, damping: 24, mass: 0.8 }}
            className="grid place-items-center"
          >
            <ArrowUp size={20} strokeWidth={2.4} />
          </motion.span>
        </button>
      </form>
    </div>
  );
}
