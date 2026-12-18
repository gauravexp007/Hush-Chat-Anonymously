import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { AuthScreen } from '../auth/AuthScreen';

const FLOW = [0.65, 0, 0.35, 1] as const;
const VEIL_EASE = [0.76, 0, 0.24, 1] as const;
const TILE_SIZE = 'clamp(148px, 27vmin, 184px)';

type Box = { x: number; y: number; w: number; h: number; vw: number; vh: number };

/**
 * The opening story. The lavender wall shrinks into the logo tile. The face
 * bounces in, the mask lands on it, a light bar sweeps across, then the word
 * "hush" writes itself and the line below fades in.
 */
export function LandingPage({ resetToken }: { resetToken?: string }) {
  const reduced = useReducedMotion() ?? false;
  const [showIntro, setShowIntro] = useState(
    () => !new URLSearchParams(location.search).get('reset'),
  );
  const [stage, setStage] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const tileRef = useRef<HTMLDivElement>(null);

  const finish = useCallback(() => setShowIntro(false), []);

  /* The story fills the window. No page bars appear while it plays. */
  useEffect(() => {
    if (!showIntro) return;
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = 'hidden';
    return () => {
      root.style.overflow = before;
    };
  }, [showIntro]);

  /* Measure the logo tile, so the lavender wall can shrink into it. */
  useLayoutEffect(() => {
    if (!showIntro) return;
    const measure = () => {
      const rect = tileRef.current?.getBoundingClientRect();
      if (!rect) return;
      setBox({
        x: rect.left,
        y: rect.top,
        w: rect.width,
        h: rect.height,
        vw: window.innerWidth,
        vh: window.innerHeight,
      });
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [showIntro]);

  useEffect(() => {
    if (!showIntro) return;
    if (reduced) {
      finish();
      return;
    }
    const timers = [
      window.setTimeout(() => setStage(1), 1600),
      window.setTimeout(() => finish(), 6900),
    ];
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [showIntro, reduced, finish]);

  return (
    <>
      <AuthScreen resetToken={resetToken} enter={!showIntro} />

      <AnimatePresence>
        {showIntro ? (
          <motion.div
            key="intro"
            className="fixed inset-0 z-30 overflow-hidden bg-bg px-5"
            initial={false}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 1.015, filter: 'blur(10px)' }}
            transition={{ duration: 0.85, ease: FLOW }}
          >
            <div
              aria-hidden
              className="accent-halo pointer-events-none absolute left-1/2 top-[42%] size-[min(120vw,820px)] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl"
              style={{
                animation: 'intro-halo 1.4s cubic-bezier(0.16, 1, 0.3, 1) 1.3s both',
              }}
            />

            <div className="relative grid h-full place-items-center">
              <div className="flex w-full max-w-[780px] flex-col items-center text-center">
                <div
                  ref={tileRef}
                  className="relative z-30 shrink-0"
                  style={{ width: TILE_SIZE, height: TILE_SIZE }}
                >
                  <div className="absolute inset-0" style={{ borderRadius: '25%' }}>
                    <svg
                      viewBox="0 0 200 200"
                      className="absolute inset-0 size-full overflow-visible"
                      aria-hidden
                    >
                      <defs>
                        <linearGradient id="intro-bubble" x1="0.15" y1="0" x2="0.85" y2="1">
                          <stop offset="0" stopColor="#fdfbff" />
                          <stop offset="0.48" stopColor="#ede4ff" />
                          <stop offset="1" stopColor="#cdb8ff" />
                        </linearGradient>
                        <linearGradient id="intro-mask" x1="0.2" y1="0" x2="0.75" y2="1">
                          <stop offset="0" stopColor="#ffffff" />
                          <stop offset="0.55" stopColor="#f8f4ff" />
                          <stop offset="1" stopColor="#dfd0ff" />
                        </linearGradient>
                        <linearGradient id="intro-eye" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0" stopColor="#5f45bd" />
                          <stop offset="1" stopColor="#9a82ea" />
                        </linearGradient>
                      </defs>

                      {/* The chat bubble face */}
                      <g className="intro-bubble">
                        <path
                          d="M101 41 C135 41 161 65 161 97 C161 129 135 154 102 154 C94 154 86 153 79 150 L55 164 C51 166 47 162 49 158 L57 139 C44 128 38 112 38 97 C38 65 67 41 101 41 Z"
                          fill="url(#intro-bubble)"
                          stroke="rgba(255,255,255,0.75)"
                          strokeWidth="1.6"
                        />
                        <ellipse
                          cx="82"
                          cy="67"
                          rx="27"
                          ry="11"
                          fill="#ffffff"
                          opacity="0.55"
                          transform="rotate(-18 82 67)"
                        />
                      </g>

                      {/* The small smile under the mask */}
                      <path
                        className="intro-smile"
                        d="M87 134 C94 143 106 143 113 134"
                        fill="none"
                        stroke="#8768dc"
                        strokeWidth="3.2"
                        strokeLinecap="round"
                      />

                      {/* The mask, or goggles, of the logo */}
                      <g className="intro-mask-group">
                        <path
                          d="M25 68 C43 55 66 65 87 78 C94 82 106 82 113 78 C134 65 157 55 175 68 C182 85 176 105 160 115 C143 125 125 125 111 118 C105 115 102 116 100 119 C98 116 95 115 89 118 C75 125 57 125 40 115 C24 105 18 85 25 68 Z"
                          fill="url(#intro-mask)"
                          stroke="rgba(255,255,255,0.9)"
                          strokeWidth="1.4"
                        />
                        <g className="intro-eyes">
                          <g className="intro-eye">
                            <path
                              d="M50 93 C60 82 82 84 93 97 C82 103 61 104 50 93 Z"
                              fill="url(#intro-eye)"
                            />
                            <ellipse cx="72" cy="96.5" rx="4.2" ry="4.8" fill="#46308f" />
                            <circle cx="70.6" cy="94.8" r="1.4" fill="#ffffff" opacity="0.9" />
                          </g>
                          <g className="intro-eye intro-eye-right">
                            <path
                              d="M150 93 C140 82 118 84 107 97 C118 103 139 104 150 93 Z"
                              fill="url(#intro-eye)"
                            />
                            <ellipse cx="128" cy="96.5" rx="4.2" ry="4.8" fill="#46308f" />
                            <circle cx="126.6" cy="94.8" r="1.4" fill="#ffffff" opacity="0.9" />
                          </g>
                        </g>
                        <path
                          d="M39 71 C51 65 64 70 78 79"
                          fill="none"
                          stroke="#ffffff"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          opacity="0.85"
                        />
                        <path
                          d="M161 71 C149 65 136 70 122 79"
                          fill="none"
                          stroke="#ffffff"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          opacity="0.85"
                        />
                      </g>
                    </svg>

                    {/* The shining bar that sweeps across the logo */}
                    <div
                      className="pointer-events-none absolute inset-0 overflow-hidden"
                      style={{ borderRadius: '25%' }}
                    >
                      <span className="intro-shine" />
                    </div>
                  </div>
                </div>

                <div className="intro-word relative mt-2 leading-none sm:mt-4">
                  <span className="intro-script">hush</span>
                  <span aria-hidden className="intro-pen" />
                </div>

                <p className="intro-desc mt-1 max-w-[37ch] text-[17px] leading-relaxed text-[#d8d0ee] sm:mt-2 sm:text-[18.5px]">
                  A quiet place to talk without your name. One account, and a new mask in every
                  room. Your mail stays hidden.
                </p>
              </div>
            </div>

            {/* The lavender wall. It starts full screen and shrinks into the tile. */}
            {box ? (
              <motion.div
                aria-hidden
                className="intro-veil pointer-events-none fixed left-0 top-0 z-20"
                initial={{
                  x: 0,
                  y: 0,
                  width: box.vw,
                  height: box.vh,
                  borderRadius: 0,
                  boxShadow: '0 0 0 0 rgba(154,124,245,0)',
                }}
                animate={{
                  x: box.x,
                  y: box.y,
                  width: box.w,
                  height: box.h,
                  borderRadius: box.w * 0.25,
                  boxShadow: '0 30px 84px -22px rgba(154,124,245,0.62)',
                }}
                transition={{ duration: 1.05, delay: 0.5, ease: VEIL_EASE }}
              />
            ) : null}

            <motion.button
              type="button"
              onClick={finish}
              className="absolute bottom-7 right-5 z-50 rounded-full border border-line px-4 py-2 text-[13px] uppercase tracking-[0.16em] text-muted transition-colors duration-500 hover:text-text sm:right-7"
              initial={{ opacity: 0 }}
              animate={{ opacity: stage >= 1 ? 1 : 0 }}
              transition={{ duration: 0.8, ease: FLOW }}
            >
              Skip
            </motion.button>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
