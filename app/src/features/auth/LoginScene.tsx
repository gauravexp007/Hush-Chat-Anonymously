import { motion, useReducedMotion } from 'motion/react';

/**
 * Cute dolls for the left side of the sign-in page.
 * Every motion is slow and small, and it stops for people who ask for less motion.
 */
function float(delay: number, distance: number, seconds: number, reduced: boolean) {
  if (reduced) return {};
  return {
    animate: { y: [0, -distance, 0] },
    transition: { duration: seconds, delay, repeat: Infinity, ease: 'easeInOut' as const },
  };
}

function Blink({ x, y, r = 3.2 }: { x: number; y: number; r?: number }) {
  return (
    <motion.g
      animate={{ scaleY: [1, 1, 0.12, 1] }}
      transition={{ duration: 4.6, times: [0, 0.86, 0.92, 1], repeat: Infinity, ease: 'easeInOut' }}
      style={{ originY: `${y}px`, originX: `${x}px` }}
    >
      <circle cx={x} cy={y} r={r} fill="var(--text)" />
    </motion.g>
  );
}

function Bear({ reduced }: { reduced: boolean }) {
  return (
    <motion.svg
      viewBox="0 0 120 132"
      width="120"
      height="132"
      aria-hidden
      className="drop-shadow-[0_18px_24px_rgba(0,0,0,0.35)]"
      {...float(0, 7, 5.2, reduced)}
    >
      {/* ears */}
      <circle cx="30" cy="34" r="15" fill="var(--surface-2)" stroke="var(--line)" strokeWidth="3" />
      <circle cx="90" cy="34" r="15" fill="var(--surface-2)" stroke="var(--line)" strokeWidth="3" />
      <circle cx="30" cy="34" r="6.5" fill="var(--accent)" opacity="0.55" />
      <circle cx="90" cy="34" r="6.5" fill="var(--accent)" opacity="0.55" />
      {/* head */}
      <circle cx="60" cy="62" r="40" fill="var(--surface-2)" stroke="var(--line)" strokeWidth="3" />
      {/* mask band */}
      <rect
        x="20"
        y="49"
        width="80"
        height="26"
        rx="13"
        fill="var(--accent)"
        opacity="0.92"
      />
      <Blink x={45} y={62} />
      <Blink x={75} y={62} />
      {/* muzzle */}
      <ellipse cx="60" cy="86" rx="15" ry="11" fill="var(--bg)" opacity="0.5" />
      <motion.path
        d="M54 86 q6 6 12 0"
        stroke="var(--text)"
        strokeWidth="2.6"
        strokeLinecap="round"
        fill="none"
        animate={reduced ? {} : { d: ['M54 86 q6 6 12 0', 'M54 87 q6 4 12 0', 'M54 86 q6 6 12 0'] }}
        transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
      />
      {/* body */}
      <rect
        x="30"
        y="100"
        width="60"
        height="26"
        rx="13"
        fill="var(--surface)"
        stroke="var(--line)"
        strokeWidth="3"
      />
      <circle cx="60" cy="113" r="4" fill="var(--accent)" />
    </motion.svg>
  );
}

function Cat({ reduced }: { reduced: boolean }) {
  return (
    <motion.svg
      viewBox="0 0 120 140"
      width="120"
      height="140"
      aria-hidden
      className="drop-shadow-[0_18px_24px_rgba(0,0,0,0.35)]"
      {...float(0.7, 9, 6.1, reduced)}
    >
      {/* ears */}
      <path
        d="M28 44 L34 14 L58 34 Z"
        fill="var(--surface-2)"
        stroke="var(--line)"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path
        d="M92 44 L86 14 L62 34 Z"
        fill="var(--surface-2)"
        stroke="var(--line)"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {/* head */}
      <rect
        x="20"
        y="30"
        width="80"
        height="72"
        rx="34"
        fill="var(--surface-2)"
        stroke="var(--line)"
        strokeWidth="3"
      />
      <Blink x={45} y={62} r={3.6} />
      <Blink x={75} y={62} r={3.6} />
      {/* whiskers */}
      <g stroke="var(--muted)" strokeWidth="2" strokeLinecap="round" opacity="0.7">
        <path d="M18 70 h14" />
        <path d="M18 78 h13" />
        <path d="M102 78 h-13" />
        <path d="M102 70 h-14" />
      </g>
      {/* nose and smile */}
      <path d="M57 72 l3 -4 l3 4 z" fill="var(--accent)" />
      <path
        d="M60 74 q-7 8 -13 2 M60 74 q7 8 13 2"
        stroke="var(--text)"
        strokeWidth="2.4"
        strokeLinecap="round"
        fill="none"
        opacity="0.75"
      />
      {/* body and tail */}
      <rect
        x="32"
        y="100"
        width="56"
        height="30"
        rx="15"
        fill="var(--surface)"
        stroke="var(--line)"
        strokeWidth="3"
      />
      <motion.path
        d="M88 118 q22 2 18 -20"
        stroke="var(--accent)"
        strokeWidth="6"
        strokeLinecap="round"
        fill="none"
        animate={reduced ? {} : { rotate: [0, 8, 0] }}
        transition={{ duration: 5.4, repeat: Infinity, ease: 'easeInOut' }}
        style={{ originX: '88px', originY: '118px' }}
      />
    </motion.svg>
  );
}

function Ghost({ reduced }: { reduced: boolean }) {
  return (
    <motion.svg
      viewBox="0 0 110 130"
      width="110"
      height="130"
      aria-hidden
      className="drop-shadow-[0_18px_24px_rgba(0,0,0,0.35)]"
      {...float(1.4, 6, 4.4, reduced)}
    >
      <path
        d="M18 66 a37 37 0 0 1 74 0 v40 q-9 7 -18 0 q-9 7 -19 0 q-9 7 -19 0 q-9 7 -18 0 Z"
        fill="var(--surface-2)"
        stroke="var(--line)"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <Blink x={42} y={60} r={3.4} />
      <Blink x={68} y={60} r={3.4} />
      <circle cx="32" cy="74" r="4.5" fill="var(--accent)" opacity="0.45" />
      <circle cx="78" cy="74" r="4.5" fill="var(--accent)" opacity="0.45" />
      <path
        d="M50 72 q5 5 10 0"
        stroke="var(--text)"
        strokeWidth="2.4"
        strokeLinecap="round"
        fill="none"
        opacity="0.8"
      />
      <circle cx="55" cy="100" r="4" fill="var(--accent)" />
    </motion.svg>
  );
}

export function LoginScene() {
  const reduced = useReducedMotion() ?? false;
  return (
    <div className="relative mt-10 select-none" aria-hidden>
      {/* soft glow behind the dolls */}
      <div
        className="pointer-events-none absolute inset-x-2 bottom-4 top-6 rounded-full opacity-40 blur-2xl"
        style={{
          background:
            'radial-gradient(ellipse at 50% 60%, color-mix(in srgb, var(--accent) 35%, transparent), transparent 70%)',
        }}
      />
      <div className="relative flex items-end justify-center gap-1 sm:gap-3">
        <Ghost reduced={reduced} />
        <Bear reduced={reduced} />
        <Cat reduced={reduced} />
      </div>
      {/* shelf */}
      <div className="mx-auto mt-1 h-px w-4/5 bg-line" />
      <p className="mt-4 text-center text-[13px] uppercase tracking-[0.18em] text-muted">
        three quiet friends
      </p>
    </div>
  );
}
