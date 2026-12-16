import { motion, useReducedMotion } from 'motion/react';

export function TypingDots({ mask }: { mask: string }) {
  const reduced = useReducedMotion();

  return (
    <motion.div
      initial={reduced ? { opacity: 0 } : { opacity: 0, x: -6 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
      className="flex items-center gap-2 px-3 sm:px-5"
      aria-live="polite"
    >
      <div className="flex h-9 items-center gap-1.5 rounded-lg bg-surface2 px-3">
        {[0, 1, 2].map((index) => (
          <motion.span
            key={index}
            className="size-1.5 rounded-full bg-muted"
            animate={reduced ? undefined : { y: [0, -3, 0], opacity: [0.45, 1, 0.45] }}
            transition={
              reduced
                ? undefined
                : { duration: 1.1, repeat: Infinity, ease: 'easeInOut', delay: index * 0.12 }
            }
          />
        ))}
      </div>
      <motion.span
        initial={reduced ? undefined : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.36, ease: 'easeOut', delay: 0.06 }}
        className="text-[14px] text-muted"
      >
        {mask} is typing
      </motion.span>
    </motion.div>
  );
}
