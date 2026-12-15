import { useId } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { cn } from '../lib/cn';

/**
 * The hush mark: a messaging bubble with closed eyes and three quiet dots.
 * The eyes blink, the dots breathe, and a soft sheen slides over the bubble,
 * so the logo itself is alive even when it sits still.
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
      viewBox="0 0 64 64"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      className={cn(
        glow && 'drop-shadow-[0_18px_44px_rgb(var(--accent-glow)/0.5)]',
        className,
      )}
    >
      <defs>
        <linearGradient id={fill} gradientUnits="userSpaceOnUse" x1="4" y1="4" x2="60" y2="56">
          <stop offset="0%" stopColor="var(--accent-1)" />
          <stop offset="46%" stopColor="var(--accent-3)" />
          <stop offset="100%" stopColor="var(--accent-2)" />
        </linearGradient>
        <radialGradient id={shine} gradientUnits="userSpaceOnUse" cx="22" cy="14" r="30">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.66" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
      </defs>

      <g className="mark-drift-inner">
        <rect x="4" y="5" width="56" height="42" rx="17" fill={`url(#${fill})`} />
        {/* The tail turns the block into a speech bubble, like a chat app icon. */}
        <path
          d="M17.5 44.5v10.2a3 3 0 0 0 4.9 2.2l11.4-12.4Z"
          fill={`url(#${fill})`}
        />
        <ellipse
          className="mark-shine"
          cx="18"
          cy="13"
          rx="16"
          ry="10"
          fill={`url(#${shine})`}
        />
      </g>

      <g
        className="mark-eyes"
        fill="none"
        stroke="var(--accent-ink)"
        strokeWidth="3.1"
        strokeLinecap="round"
        opacity="0.9"
      >
        <path d="M17.6 24.6c3 3.4 7.3 3.4 10.3 0" />
        <path d="M36.1 24.6c3 3.4 7.3 3.4 10.3 0" />
      </g>

      <g fill="var(--accent-ink)" opacity="0.7">
        <circle className="mark-dot mark-dot-1" cx="24.5" cy="35.5" r="2.5" />
        <circle className="mark-dot mark-dot-2" cx="32" cy="35.5" r="2.5" />
        <circle className="mark-dot mark-dot-3" cx="39.5" cy="35.5" r="2.5" />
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
