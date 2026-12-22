import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Eraser, Loader2, Send, X } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { IconButton } from '../../components/ui/IconButton';
import { api } from '../../lib/api';
import { cn } from '../../lib/cn';

const STICKERS = [
  '🫠', '🫶', '👀', '🫡', '🥲', '😴', '😤', '🤝', '🫥', '🧠', '🍜', '☕',
  '🌚', '🌝', '🪩', '🕯️', '🎧', '🎲', '🧩', '🪴', '🐈', '🐸', '💤', '🫧',
];

export function StickerSheet({
  open,
  onPick,
  onClose,
}: {
  open: boolean;
  onPick: (sticker: string) => void;
  onClose: () => void;
}) {
  const reduced = useReducedMotion();
  return (
    <AnimatePresence initial={false}>
      {open ? (
        <motion.div
          initial={reduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="overflow-hidden border-b border-line"
        >
          <div className="mx-auto w-full max-w-[880px] px-3 py-2">
            <div className="flex items-center justify-between gap-2 pb-1">
              <p className="text-[13px] text-muted">Stickers send as one big glyph.</p>
              <button
                type="button"
                onClick={onClose}
                className="text-[13px] text-muted underline-offset-4 hover:text-text hover:underline"
              >
                Close
              </button>
            </div>
            <div className="grid grid-cols-8 gap-1 sm:grid-cols-12">
              {STICKERS.map((sticker) => (
                <button
                  key={sticker}
                  type="button"
                  onClick={() => onPick(sticker)}
                  aria-label={`Send sticker ${sticker}`}
                  className="grid h-11 place-items-center rounded-sm text-[28px] leading-none transition-colors duration-100 hover:bg-surface2 active:scale-[0.97]"
                >
                  {sticker}
                </button>
              ))}
            </div>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

const COLORS = ['#F2F5F3', '#C6F24E', '#7FC8F8', '#FF6B5E'];
const SIZES = [4, 9, 18];

export function DrawingBoard({
  open,
  onClose,
  onSend,
  notify,
}: {
  open: boolean;
  onClose: () => void;
  onSend: (url: string) => Promise<boolean> | void;
  notify: (text: string) => void;
}) {
  const reduced = useReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const [color, setColor] = useState(COLORS[1]);
  const [size, setSize] = useState(SIZES[1]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const scale = 2;
    canvas.width = canvas.clientWidth * scale;
    canvas.height = canvas.clientHeight * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(scale, scale);
    ctx.fillStyle = '#14191b';
    ctx.fillRect(0, 0, canvas.clientWidth, canvas.clientHeight);
  }, [open]);

  function point(event: React.PointerEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function start(event: React.PointerEvent<HTMLCanvasElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    drawing.current = true;
    last.current = point(event);
    stroke(event);
  }

  function stroke(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    const p = point(event);
    if (!ctx || !last.current) return;
    ctx.strokeStyle = color;
    ctx.lineWidth = size;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(last.current.x, last.current.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    last.current = p;
  }

  function stop() {
    drawing.current = false;
    last.current = null;
  }

  function clear() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.fillStyle = '#14191b';
    ctx.fillRect(0, 0, canvas.clientWidth, canvas.clientHeight);
  }

  async function send() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setBusy(true);
    try {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('empty');
      const { url } = await api.upload(blob, 'drawing.png');
      await onSend(url);
      onClose();
    } catch {
      notify('The drawing did not send. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AnimatePresence>
      {open ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
          <motion.div
            className="absolute inset-0 bg-black/70"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Draw a picture"
            initial={reduced ? { opacity: 0 } : { y: 40, opacity: 0 }}
            animate={reduced ? { opacity: 1 } : { y: 0, opacity: 1 }}
            exit={reduced ? { opacity: 0 } : { y: 24, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 340, damping: 34 }}
            className="elev-3 relative w-full max-w-[520px] overflow-hidden rounded-t-xl border border-line bg-surface sm:rounded-lg"
          >
            <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
              <div>
                <h2 className="display text-lg font-semibold">Draw a picture</h2>
                <p className="text-[13px] text-muted">It sends as an image in this room.</p>
              </div>
              <IconButton label="Close drawing board" onClick={onClose}>
                <X size={18} strokeWidth={2} />
              </IconButton>
            </div>

            <div className="p-3">
              <canvas
                ref={canvasRef}
                onPointerDown={start}
                onPointerMove={stroke}
                onPointerUp={stop}
                onPointerLeave={stop}
                className="h-[240px] w-full touch-none rounded-md border border-line bg-[#14191b]"
                aria-label="Drawing area"
              />

              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5" role="group" aria-label="Brush colour">
                  {COLORS.map((swatch) => (
                    <button
                      key={swatch}
                      type="button"
                      aria-label={`Use ${swatch}`}
                      aria-pressed={color === swatch}
                      onClick={() => setColor(swatch)}
                      className={cn(
                        'size-7 rounded-full border-2 transition-transform duration-150 active:scale-[0.96]',
                        color === swatch ? 'border-text' : 'border-transparent',
                      )}
                      style={{ backgroundColor: swatch }}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-1.5" role="group" aria-label="Brush size">
                  {SIZES.map((value) => (
                    <button
                      key={value}
                      type="button"
                      aria-label={`Brush ${value}`}
                      aria-pressed={size === value}
                      onClick={() => setSize(value)}
                      className={cn(
                        'grid size-8 place-items-center rounded-sm border transition-colors duration-150',
                        size === value
                          ? 'border-accent text-text'
                          : 'border-line text-muted hover:text-text',
                      )}
                    >
                      <span
                        className="rounded-full bg-current"
                        style={{ width: value, height: value }}
                      />
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={clear}
                  className="inline-flex items-center gap-1.5 text-[13px] text-muted transition-colors duration-150 hover:text-text"
                >
                  <Eraser size={13} strokeWidth={2} />
                  Clear
                </button>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-line px-3 py-2.5">
              <Button variant="ghost" onClick={onClose}>
                Cancel
              </Button>
              <Button onClick={send} disabled={busy}>
                {busy ? (
                  <Loader2 size={16} strokeWidth={2.2} className="animate-spin" />
                ) : (
                  <Send size={16} strokeWidth={2.2} />
                )}
                Send drawing
              </Button>
            </div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}
