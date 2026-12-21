import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { AuthScreen } from '../auth/AuthScreen';

const FLOW = [0.65, 0, 0.35, 1] as const;
const VEIL_EASE = [0.76, 0, 0.24, 1] as const;
const TILE_SIZE = 'clamp(116px, 20vmin, 172px)';

/* The line under the word types itself while "hush" is being written. */
const DESC =
  'A quiet place to talk without your name. One account, and a new mask in every room. Your mail stays hidden.';
const TYPE_START_MS = 3400;
const TYPE_STEP_MS = 24;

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
  const [typed, setTyped] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const tileRef = useRef<HTMLDivElement>(null);
  const descRef = useRef<HTMLParagraphElement>(null);
  const caretRef = useRef<HTMLSpanElement>(null);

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

  /* The line under the word types itself, while "hush" is written. */
  useEffect(() => {
    if (!showIntro) return;
    if (reduced) {
      setTyped(DESC.length);
      return;
    }
    let count = 0;
    let tick = 0;
    const start = window.setTimeout(() => {
      tick = window.setInterval(() => {
        count += 1;
        setTyped(count);
        if (count >= DESC.length) window.clearInterval(tick);
      }, TYPE_STEP_MS);
    }, TYPE_START_MS);
    return () => {
      window.clearTimeout(start);
      window.clearInterval(tick);
    };
  }, [showIntro, reduced]);

  /* The caret sits right after the last typed letter, on the same line. */
  useLayoutEffect(() => {
    const p = descRef.current;
    const caret = caretRef.current;
    if (!p || !caret || typed === 0) return;
    const last = p.querySelectorAll<HTMLElement>('.intro-char')[typed - 1];
    if (!last) return;
    const pRect = p.getBoundingClientRect();
    const lastRect = last.getBoundingClientRect();
    caret.style.left = `${lastRect.right - pRect.left}px`;
    caret.style.top = `${lastRect.top - pRect.top}px`;
    caret.style.height = `${lastRect.height}px`;
  }, [typed]);

  useEffect(() => {
    if (!showIntro) return;
    if (reduced) {
      finish();
      return;
    }
    const timers = [
      window.setTimeout(() => setStage(1), 1600),
      window.setTimeout(() => finish(), 7600),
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
            {/* The whole page sways a little, like a slow breath. */}
            <div className="intro-swing absolute inset-0">
              {/* Flat 2D art about hush, placed around the page at mixed sizes. */}
              <div aria-hidden className="pointer-events-none absolute inset-0 z-0">
                <div
                  className="intro-art intro-art-1"
                  style={{ left: '6%', top: '16%', width: 118, height: 118, rotate: '-8deg' }}
                >
                  <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 50V28a12 12 0 0 1 24 0v22l-4-3.2-4 3.2-4-3.2-4 3.2-4-3.2z" />
                    <circle cx="27" cy="29" r="1.7" fill="currentColor" stroke="none" />
                    <circle cx="37" cy="29" r="1.7" fill="currentColor" stroke="none" />
                    <path d="M29 37c1 1 5 1 6 0" />
                  </svg>
                </div>

                <div
                  className="intro-art intro-art-2"
                  style={{ right: '7%', top: '15%', width: 92, height: 92, rotate: '7deg' }}
                >
                  <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 22a8 8 0 0 1 8-8h24a8 8 0 0 1 8 8v12a8 8 0 0 1-8 8H31l-9 8v-8h-2a8 8 0 0 1-8-8z" />
                    <circle cx="24" cy="27" r="1.9" fill="currentColor" stroke="none" />
                    <circle cx="32" cy="27" r="1.9" fill="currentColor" stroke="none" />
                    <circle cx="40" cy="27" r="1.9" fill="currentColor" stroke="none" />
                  </svg>
                </div>

                <div
                  className="intro-art intro-art-3"
                  style={{ left: '11%', bottom: '19%', width: 106, height: 106, rotate: '5deg' }}
                >
                  <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M8 30c7-5 15-7 24-7s17 2 24 7c-1 9-5 15-10 15-4 0-6-3-7-8-2 1-5 1.6-7 1.6S28 38 26 37c-1 5-3 8-7 8-5 0-9-6-11-15z" />
                    <circle cx="24" cy="30" r="2" fill="currentColor" stroke="none" />
                    <circle cx="40" cy="30" r="2" fill="currentColor" stroke="none" />
                  </svg>
                </div>

                <div
                  className="intro-art intro-art-4"
                  style={{ right: '9%', bottom: '17%', width: 88, height: 88, rotate: '-6deg' }}
                >
                  <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="9" y="17" width="46" height="30" rx="6" />
                    <path d="m12 23 20 13 20-13" />
                    <path d="M13 49 51 15" />
                  </svg>
                </div>

                <div
                  className="intro-art intro-art-5"
                  style={{ left: '27%', top: '9%', width: 46, height: 46, rotate: '12deg' }}
                >
                  <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M32 50S14 39 14 27.5A9.5 9.5 0 0 1 32 23a9.5 9.5 0 0 1 18 4.5C50 39 32 50 32 50z" />
                  </svg>
                </div>

                <div
                  className="intro-art intro-art-6"
                  style={{ right: '24%', top: '29%', width: 56, height: 56, rotate: '-4deg' }}
                >
                  <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M40 12a20 20 0 1 0 12 34 22 22 0 0 1-12-34z" />
                    <path d="M48 13v6M45 16h6" />
                  </svg>
                </div>

                <div
                  className="intro-art intro-art-7"
                  style={{ left: '3.5%', top: '52%', width: 44, height: 44, rotate: '8deg' }}
                >
                  <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="17" y="29" width="30" height="22" rx="7" />
                    <path d="M24 29v-6a8 8 0 0 1 16 0v6" />
                    <circle cx="32" cy="39" r="2.6" fill="currentColor" stroke="none" />
                  </svg>
                </div>

                <div
                  className="intro-art intro-art-8"
                  style={{ right: '3%', bottom: '41%', width: 38, height: 38, rotate: '-10deg' }}
                >
                  <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <path d="M32 10v12M32 42v12M10 32h12M42 32h12" />
                    <circle cx="32" cy="32" r="5" />
                  </svg>
                </div>


              </div>

              <div
                aria-hidden
                className="accent-halo pointer-events-none absolute left-1/2 top-1/2 size-[min(120vw,820px)] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl"
                style={{
                  animation: 'intro-halo 1.4s cubic-bezier(0.16, 1, 0.3, 1) 1.3s both',
                }}
              />

            {/* The mark, the word and the line sit in one stack in the middle of
                the page. The stack is centered as a whole, so a short screen
                never pushes the last line off the bottom. */}
            <div className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center px-5 pb-14 text-center sm:pb-10">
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

              <div className="intro-word relative mt-[clamp(14px,3.2vh,34px)] leading-none">
                <IntroWord reduced={reduced} />
              </div>

              <p
                ref={descRef}
                className="intro-desc relative mt-[clamp(12px,2.4vh,26px)] max-w-[min(92vw,42ch)] text-[#e6dffa]"
              >
                <span className="sr-only">{DESC}</span>
                <span aria-hidden>
                  {Array.from(DESC).map((ch, i) => (
                    <span key={`${ch}-${i}`} className="intro-char" style={{ opacity: i < typed ? 1 : 0 }}>
                      {ch}
                    </span>
                  ))}
                </span>
                {typed > 0 && typed < DESC.length ? (
                  <span ref={caretRef} aria-hidden className="intro-caret" />
                ) : null}
              </p>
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
                    /* The glow leaves with the wall, so no bright rim shows
                       through the soft edge of the logo. */
                    opacity: 0,
                  }}
                  transition={{
                    duration: 1.05,
                    delay: 0.5,
                    ease: VEIL_EASE,
                    opacity: { delay: 1.8, duration: 0.45, ease: 'easeOut' },
                  }}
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
                    /* The wall goes once the logo sits on it. Its own rounded
                       edge would show as a second edge around the logo. */
                    opacity: 0,
                  }}
                  transition={{
                    duration: 1.05,
                    delay: 0.5,
                    ease: VEIL_EASE,
                    times: [0, 0.55, 1],
                    opacity: { delay: 1.8, duration: 0.45, ease: 'easeOut' },
                  }}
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
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}

const WORD = ['h', 'u', 's', 'h'];
/** Fall back if the word cannot be measured. */
const MEET_FALLBACK = [42, 14, -14, -42];

/**
 * The brand name builds itself. The two h letters fade in far apart, come
 * close and sit on top of each other in the middle, then open out to the
 * sides while the u and the s fade in between them.
 */
function IntroWord({ reduced }: { reduced: boolean }) {
  const wordRef = useRef<HTMLSpanElement>(null);
  const [meet, setMeet] = useState<number[] | null>(null);

  /* Measure where each letter sits, so the two h letters meet in the middle. */
  useLayoutEffect(() => {
    const el = wordRef.current;
    if (!el) return;
    const measure = () => {
      const word = el.getBoundingClientRect();
      const mid = word.left + word.width / 2;
      const glyphs = Array.from(el.querySelectorAll<HTMLElement>('.intro-glyph'));
      if (glyphs.length !== WORD.length || !word.width) return;
      setMeet(
        glyphs.map((glyph) => {
          const rect = glyph.getBoundingClientRect();
          return mid - (rect.left + rect.width / 2);
        }),
      );
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  const ready = !reduced && meet !== null;

  return (
    <span ref={wordRef} className="intro-script" aria-label="hush">
      {WORD.map((letter, index) => {
        const isFront = index === 0;
        const isBack = index === WORD.length - 1;
        const isH = isFront || isBack;
        const centre = (meet ?? MEET_FALLBACK)[index];
        /* The back h stops a little short of the middle, and sits lower, so
           only a corner of it shows behind the front h. */
        const behind = centre * 0.62;
        return (
          <motion.span
            key={`${letter}-${index}`}
            aria-hidden
            className={`intro-glyph${
              isFront ? ' intro-glyph--front' : isBack ? ' intro-glyph--back' : ''
            }`}
            initial={ready ? { x: centre * 2.4, opacity: 0 } : false}
            animate={
              ready
                ? isFront
                  ? {
                      x: [centre * 2.4, centre, centre, 0],
                      opacity: [0, 1, 1, 1],
                      y: 0,
                    }
                  : isBack
                    ? {
                        x: [centre * 2.4, behind, behind, 0],
                        opacity: [0, 1, 0.16, 1],
                        y: [0, 10, 10, 0],
                      }
                    : { x: 0, opacity: [0, 0, 0, 1] }
                : { x: 0, opacity: 1, y: 0 }
            }
            transition={
              ready
                ? isH
                  ? {
                      duration: 1.85,
                      times: [0, 0.34, 0.6, 1],
                      ease: [0.55, 0, 0.28, 1],
                      delay: 1.35,
                    }
                  : {
                      duration: 1.05,
                      times: [0, 0.45, 0.8, 1],
                      ease: [0.4, 0, 0.2, 1],
                      delay: 2.25,
                    }
                : { duration: 0.3 }
            }
          >
            {letter}
          </motion.span>
        );
      })}
    </span>
  );
}
