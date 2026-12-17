import { motion, useReducedMotion } from 'motion/react';
import { cn } from '../lib/cn';

/**
 * The hush mark: the lavender app icon, a white mask over a chat bubble.
 * It keeps its lavender colours in every theme.
 */
export function HushMark({
  className,
  glow = false,
  title,
}: {
  className?: string;
  glow?: boolean;
  title?: string;
}) {
  return (
    <img
      src="/logo.webp"
      alt={title ?? ''}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      draggable={false}
      className={cn(
        'inline-block shrink-0 select-none object-contain',
        glow && 'drop-shadow-[0_18px_44px_rgb(196_174_247/0.5)]',
        className,
      )}
    />
  );
}

/** The word "hush", one letter at a time. Glow comes from the accent tokens. */
export function HushWord({
  className,
  letterClassName,
  animate = false,
  delay = 0,
  size,
}: {
  className?: string;
  letterClassName?: string;
  animate?: boolean;
  delay?: number;
  /** Optional inline font size, for steps that a class cannot reach. */
  size?: string;
}) {
  const reduced = useReducedMotion() ?? false;
  const letters = 'hush'.split('');

  return (
    <span
      className={cn('inline-flex items-baseline', className)}
      style={size ? { fontSize: size } : undefined}
      aria-label="hush"
    >
      {letters.map((letter, index) => (
        <motion.span
          key={letter + index}
          aria-hidden
          className={cn('inline-block lowercase', letterClassName)}
          initial={animate && !reduced ? { opacity: 0, y: 22, filter: 'blur(10px)' } : false}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          transition={{
            duration: 1.8,
            delay: delay + index * 0.17,
            ease: [0.65, 0, 0.35, 1],
          }}
        >
          {letter}
        </motion.span>
      ))}
    </span>
  );
}
