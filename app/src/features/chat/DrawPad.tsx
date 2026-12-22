import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Eraser, Loader2, Send, Undo2, X } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { IconButton } from '../../components/ui/IconButton';
import { api } from '../../lib/api';
import { cn } from '../../lib/cn';

const COLORS = ['#F2F5F3', '#C6F24E', '#7FC8F8', '#FF6B5E'];
const SIZES = [4, 9, 18];
const PAPER = '#14191b';

/**
 * A drawing pad that lives inside the chat, under the messages.
 * It takes its own space, so the messages move up and nothing is covered.
 */
export function DrawPad({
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
  const history = useRef<ImageData[]>([]);
  const [color, setColor] = useState(COLORS[1]);
  const [size, setSize] = useState(SIZES[1]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const frame = requestAnimationFrame(() => {
      const scale = 2;
      canvas.width = Math.max(1, canvas.clientWidth) * scale;
      canvas.height = Math.max(1, canvas.clientHeight) * scale;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.scale(scale, scale);
      ctx.fillStyle = PAPER;
      ctx.fillRect(0, 0, canvas.clientWidth, canvas.clientHeight);
      history.current = [];
    });
    return () => cancelAnimationFrame(frame);
  }, [open]);

  function point(event: React.PointerEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function remember() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    history.current.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
    if (history.current.length > 15) history.current.shift();
  }

  function start(event: React.PointerEvent<HTMLCanvasElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    remember();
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

  function paintPaper() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, canvas.clientWidth, canvas.clientHeight);
  }

  function clear() {
    remember();
    paintPaper();
  }

  function undo() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    const shot = history.current.pop();
    if (!canvas || !ctx || !shot) return;
    ctx.putImageData(shot, 0, 0);
  }

  async function send() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setBusy(true);
    try {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('empty');
      const { url } = await api.upload(blob, 'drawing.png');
      const ok = await onSend(url);
      if (ok === false) {
        notify('The drawing did not send. Check the connection.');
        return;
      }
      history.current = [];
      paintPaper();
      notify('Drawing sent.');
    } catch {
      notify('The drawing did not send. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AnimatePresence initial={false}>
      {open ? (
        <motion.section
          aria-label="Drawing pad"
          initial={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
          transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          className="shrink-0 overflow-hidden border-t border-line bg-surface"
        >
          <div className="mx-auto w-full max-w-[880px] px-3 py-2.5">
            <div className="flex items-center justify-between gap-2 pb-2">
              <div>
                <h2 className="text-[16px] font-medium text-text">Draw</h2>
                <p className="text-[13px] text-muted">It sends as a picture in this room.</p>
              </div>
              <IconButton label="Close the drawing pad" onClick={onClose} className="size-8">
                <X size={16} strokeWidth={2} />
              </IconButton>
            </div>

            <canvas
              ref={canvasRef}
              onPointerDown={start}
              onPointerMove={stroke}
              onPointerUp={stop}
              onPointerLeave={stop}
              onPointerCancel={stop}
              aria-label="Drawing area"
              className="h-[180px] w-full touch-none rounded-md border border-line bg-[#14191b] sm:h-[220px]"
            />

            <div className="mt-2 flex flex-wrap items-center gap-2">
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
                    <span className="rounded-full bg-current" style={{ width: value, height: value }} />
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={undo}
                className="inline-flex items-center gap-1.5 text-[13px] text-muted transition-colors duration-150 hover:text-text"
              >
                <Undo2 size={13} strokeWidth={2} />
                Undo
              </button>
              <button
                type="button"
                onClick={clear}
                className="inline-flex items-center gap-1.5 text-[13px] text-muted transition-colors duration-150 hover:text-text"
              >
                <Eraser size={13} strokeWidth={2} />
                Clear
              </button>

              <Button className="ml-auto" onClick={send} disabled={busy}>
                {busy ? (
                  <Loader2 size={16} strokeWidth={2.2} className="animate-spin" />
                ) : (
                  <Send size={16} strokeWidth={2.2} />
                )}
                Send drawing
              </Button>
            </div>
          </div>
        </motion.section>
      ) : null}
    </AnimatePresence>
  );
}
