import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Check } from 'lucide-react';

export interface ToastData {
  id: number;
  text: string;
}

export function Toast({ toast }: { toast: ToastData | null }) {
  const reduced = useReducedMotion();
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4 lg:bottom-8"
    >
      <AnimatePresence>
        {toast ? (
          <motion.div
            key={toast.id}
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 420, damping: 30 }}
            className="flex max-w-[92vw] items-center gap-2.5 rounded-md border border-line bg-surface px-4 py-3 text-[16px] text-text shadow-[0_18px_40px_-24px_rgba(0,0,0,0.8)]"
          >
            <span className="grid size-5 shrink-0 place-items-center rounded-full bg-accent text-accent-ink">
              <Check size={12} strokeWidth={3} />
            </span>
            <span className="leading-snug">{toast.text}</span>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
