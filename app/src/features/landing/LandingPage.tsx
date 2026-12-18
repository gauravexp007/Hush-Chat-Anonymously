import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { AuthScreen } from '../auth/AuthScreen';

const FLOW = [0.65, 0, 0.35, 1] as const;
const VEIL_EASE = [0.76, 0, 0.24, 1] as const;
const TILE_SIZE = 'clamp(136px, 24vmin, 180px)';

type Box = { x: number; y: number; w: number; h: number; vw: number; vh: number };

/**
 * The opening story. The lavender wall shrinks into the logo tile at the
 * center of the page. The same logo image bounces in, a light bar sweeps
 * across it, then "hush" writes itself below and the line under it fades in.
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

  /* Measure the centered logo tile, so the lavender wall can shrink into it. */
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
              className="accent-halo pointer-events-none absolute left-1/2 top-1/2 size-[min(120vw,820px)] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl"
              style={{
                animation: 'intro-halo 1.4s cubic-bezier(0.16, 1, 0.3, 1) 1.3s both',
              }}
            />

            {/* The logo sits at the exact center of the page. */}
            <div className="absolute left-1/2 top-1/2 z-30 -translate-x-1/2 -translate-y-1/2">
              <div
                ref={tileRef}
                className="relative z-30 shrink-0"
                style={{ width: TILE_SIZE, height: TILE_SIZE }}
              >
                <span className="intro-logo relative z-10 block size-full">
                  <img
                    src="/logo-base.webp"
                    alt=""
                    aria-hidden
                    draggable={false}
                    className="size-full select-none object-contain drop-shadow-[0_18px_44px_rgb(196_174_247/0.5)]"
                  />
                  {/* The goggles bounce on their own, on top of the same logo. */}
                  <img
                    src="/logo-goggles.webp"
                    alt=""
                    aria-hidden
                    draggable={false}
                    className="intro-goggles absolute inset-0 size-full select-none object-contain"
                  />
                </span>

                {/* The shining bar that sweeps across the logo */}
                <div
                  className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
                  style={{ borderRadius: '25%' }}
                >
                  <span className="intro-shine" />
                </div>
              </div>

              {/* The word and description grow below the centered logo. */}
              <div className="pointer-events-none absolute left-1/2 top-full flex w-[min(92vw,780px)] -translate-x-1/2 flex-col items-center pt-2 text-center sm:pt-4">
                <div className="intro-word relative leading-none">
                  <span className="intro-script">hush</span>
                  <span aria-hidden className="intro-pen" />
                </div>

                <p className="intro-desc mt-1 max-w-[37ch] text-[17px] leading-relaxed text-[#d8d0ee] sm:mt-2 sm:text-[18.5px]">
                  A quiet place to talk without your name. One account, and a new mask in every
                  room. Your mail stays hidden.
                </p>
              </div>
            </div>

            {/* The lavender wall. It starts full screen and shrinks into the tile.
                A soft blurred twin trails behind it, so the edges stay blurry as it moves. */}
            {box ? (
              <>
                <motion.div
                  aria-hidden
                  className="intro-veil pointer-events-none fixed left-0 top-0 z-10"
                  initial={{
                    x: -18,
                    y: -18,
                    width: box.vw + 36,
                    height: box.vh + 36,
                    borderRadius: 56,
                    opacity: 0.85,
                  }}
                  animate={{
                    x: box.x - 18,
                    y: box.y - 18,
                    width: box.w + 36,
                    height: box.h + 36,
                    borderRadius: box.w * 0.36 + 18,
                    opacity: 0.85,
                  }}
                  transition={{ duration: 1.05, delay: 0.5, ease: VEIL_EASE }}
                  style={{ filter: 'blur(34px)' }}
                />
                <motion.div
                  aria-hidden
                  className="intro-veil pointer-events-none fixed left-0 top-0 z-20"
                  initial={{
                    x: 0,
                    y: 0,
                    width: box.vw,
                    height: box.vh,
                    borderRadius: 56,
                    filter: 'blur(0px)',
                    boxShadow: '0 0 0 0 rgba(154,124,245,0)',
                  }}
                  animate={{
                    x: box.x,
                    y: box.y,
                    width: box.w,
                    height: box.h,
                    borderRadius: [56, box.w * 0.55, box.w * 0.36],
                    filter: ['blur(0px)', 'blur(9px)', 'blur(0px)'],
                    boxShadow: '0 30px 84px -22px rgba(154,124,245,0.62)',
                  }}
                  transition={{ duration: 1.05, delay: 0.5, ease: VEIL_EASE, times: [0, 0.55, 1] }}
                />
              </>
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
