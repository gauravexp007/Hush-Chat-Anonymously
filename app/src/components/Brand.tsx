import { useId } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { cn } from '../lib/cn';

/**
 * The hush mark: a soft speech bubble with closed eyes.
 * The bubble says "talk". The shut eyes say "hush".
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
  const clean = useId().replace(/[^a-zA-Z0-9]/g, '');
  const fill = `hush-fill-${clean}`;
  const shine = `hush-shine-${clean}`;

  return (
    <svg
      viewBox="0 0 48 48"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      className={cn(
        glow && 'drop-shadow-[0_16px_38px_rgb(var(--accent-glow)/0.45)]',
        className,
      )}
    >
      <defs>
        <linearGradient id={fill} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--accent-1)" />
          <stop offset="48%" stopColor="var(--accent-3)" />
          <stop offset="100%" stopColor="var(--accent-2)" />
        </linearGradient>
        <radialGradient id={shine} cx="0.3" cy="0.18" r="0.75">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.6" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
      </defs>

      <path
        d="M14 4h20a10 10 0 0 1 10 10v12a10 10 0 0 1-10 10H21.6l-9.2 7.2a1.7 1.7 0 0 1-2.7-1.4v-7.2A10 10 0 0 1 4 25.4V14A10 10 0 0 1 14 4Z"
        fill={`url(#${fill})`}
      />
      <ellipse cx="16.5" cy="14" rx="11.5" ry="8" fill={`url(#${shine})`} />

      <g
        fill="none"
        stroke="var(--accent-ink)"
        strokeWidth="2.5"
        strokeLinecap="round"
        opacity="0.88"
      >
        <path d="M14.6 21.8c2.3 2.7 5.2 2.7 7.5 0" />
        <path d="M25.9 21.8c2.3 2.7 5.2 2.7 7.5 0" />
        <path d="M12.8 20.2l-1.6-1.8" />
        <path d="M35.2 20.2l1.6-1.8" />
        <path d="M22.4 30.4h5.2" />
      </g>
    </svg>
  );
}

/** The word "hush", one letter at a time. Glow comes from the accent tokens. */
export function HushWord({
  className,
  letterClassName,
  animate = false,
  delay = 0,
}: {
  className?: string;
  letterClassName?: string;
  animate?: boolean;
  delay?: number;
}) {
  const reduced = useReducedMotion() ?? false;
  const letters = 'hush'.split('');

  return (
    <span className={cn('inline-flex items-baseline', className)} aria-label="hush">
      {letters.map((letter, index) => (
        <motion.span
          key={letter + index}
          aria-hidden
          className={cn('inline-block lowercase', letterClassName)}
          initial={animate && !reduced ? { opacity: 0, y: 18, filter: 'blur(10px)' } : false}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          transition={{
            duration: 1.1,
            delay: delay + index * 0.11,
            ease: [0.65, 0, 0.35, 1],
          }}
        >
          {letter}
        </motion.span>
      ))}
    </span>
  );
}
