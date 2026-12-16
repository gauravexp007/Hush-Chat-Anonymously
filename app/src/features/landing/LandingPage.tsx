import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { AuthScreen } from '../auth/AuthScreen';
import { HushMark, HushWord } from '../../components/Brand';

const FLOW = [0.65, 0, 0.35, 1] as const;

/** The bright points. They swap on their own, one at a time, with no box. */
const points = [
  { label: 'One account', line: 'Your name stays behind the door.' },
  { label: 'A new mask', line: 'Every room gives you a new name.' },
  { label: 'No notes', line: 'Nothing is kept for later.' },
  { label: 'Your mail', line: 'Always hidden. Never shown.' },
];

const POINT_MS = 2500;

/** One tap sends these. Each one flies up on its own path. */
const QUICK_EMOJI = [
  { emoji: '😂', drift: -34 },
  { emoji: '🫶', drift: -12 },
  { emoji: '🔥', drift: 10 },
  { emoji: '👀', drift: 32 },
  { emoji: '✨', drift: 52 },
];

/**
 * The landing page. It plays one slow story on every page load, then hands over
 * to the sign-in form: the mark floats on the left, the form slides in from the
 * right.
 */
export function LandingPage({ resetToken }: { resetToken?: string }) {
  const reduced = useReducedMotion() ?? false;
  const [showIntro, setShowIntro] = useState(
    () => !new URLSearchParams(location.search).get('reset'),
  );
  const [stage, setStage] = useState(0);
  const [point, setPoint] = useState(0);
  const [bursts, setBursts] = useState<Array<{ id: number; emoji: string; drift: number }>>([]);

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

  useEffect(() => {
    if (!showIntro) return;
    if (reduced) {
      finish();
      return;
    }
    const timers = [
      window.setTimeout(() => setStage(1), 2500),
      window.setTimeout(() => setStage(2), 3700),
      window.setTimeout(() => setStage(3), 4600),
      window.setTimeout(() => finish(), 7600),
    ];
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [showIntro, reduced, finish]);

  useEffect(() => {
    if (!showIntro || stage < 3) return;
    const id = window.setInterval(() => setPoint((n) => (n + 1) % points.length), POINT_MS);
    return () => window.clearInterval(id);
  }, [showIntro, stage]);

  function sendEmoji(emoji: string, drift: number) {
    const id = Date.now() + Math.random();
    setBursts((list) => [...list, { id, emoji, drift }]);
    window.setTimeout(() => setBursts((list) => list.filter((item) => item.id !== id)), 1400);
  }

  return (
    <>
      <AuthScreen resetToken={resetToken} enter={!showIntro} />

      <AnimatePresence>
        {showIntro ? (
          <motion.div
            key="intro"
            className="fixed inset-0 z-30 overflow-hidden bg-bg px-5 sm:px-6"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 1.015, filter: 'blur(10px)' }}
            transition={{ duration: 0.9, ease: FLOW }}
          >
            <motion.div
              aria-hidden
              className="accent-halo pointer-events-none absolute left-1/2 top-1/2 size-[min(150vw,1040px)] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl"
              initial={{ opacity: 0, scale: 0.7 }}
              animate={{ opacity: 0.62, scale: 1 }}
              transition={{ duration: 3.4, ease: FLOW }}
            />

            <div aria-hidden className="pointer-events-none absolute inset-0 hidden sm:block">
              <span className="clay-orb left-[8%] top-[14%] size-24" />
              <span className="clay-orb right-[10%] top-[22%] size-16" />
              <span className="clay-orb bottom-[14%] left-[16%] size-12" />
              <span className="clay-orb bottom-[19%] right-[14%] size-20" />
            </div>

            <div className="relative grid h-full place-items-center">
              <div className="flex w-full max-w-[780px] flex-col items-center text-center">
                <motion.div
                  initial={{ opacity: 0, scale: 0.42, rotate: -14 }}
                  animate={{ opacity: 1, scale: 1, rotate: 0 }}
                  transition={{ duration: 2.6, ease: FLOW }}
                >
                  <div className={reduced ? undefined : 'mark-drift'}>
                    <HushMark className="size-[124px] sm:size-[168px]" glow />
                  </div>
                </motion.div>

                <div className="word-glow mt-6 sm:mt-7">
                  <HushWord
                    animate
                    delay={1.1}
                    letterClassName="luxe-letter"
                    className="luxe-word font-light leading-[0.82]"
                    size="clamp(5.4rem, 19vw, 10rem)"
                  />
                </div>

                <motion.p
                  className="mt-7 max-w-[38ch] text-[18px] leading-relaxed text-muted sm:text-[18.5px]"
                  initial={{ opacity: 0, y: 16 }}
                  animate={stage >= 2 ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 }}
                  transition={{ duration: 1.1, ease: FLOW }}
                >
                  A quiet place to talk without your name. One account, and a new mask in every
                  room. Your mail stays hidden.
                </motion.p>

                <div className="relative mt-8 flex min-h-[92px] w-full items-center justify-center">
                  <AnimatePresence mode="wait">
                    {stage >= 3 ? (
                      <motion.div
                        key={point}
                        initial={{ opacity: 0, y: 22, filter: 'blur(9px)' }}
                        animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                        exit={{ opacity: 0, y: -22, filter: 'blur(9px)' }}
                        transition={{ duration: 0.95, ease: FLOW }}
                        className="absolute inset-x-0"
                      >
                        <p className="luxe-label-lg">{points[point].label}</p>
                        <p className="luxe-line-lg mt-2.5">{points[point].line}</p>
                      </motion.div>
                    ) : null}
                  </AnimatePresence>
                </div>

                {/* One tap sends. The emoji leave the button on their own paths. */}
                <motion.div
                  className="relative mt-2 flex items-center justify-center gap-2.5"
                  initial={{ opacity: 0, y: 14 }}
                  animate={stage >= 3 ? { opacity: 1, y: 0 } : { opacity: 0, y: 14 }}
                  transition={{ duration: 0.9, ease: FLOW }}
                >
                  <div
                    aria-hidden
                    className="pointer-events-none absolute bottom-full left-1/2 h-40 w-64 -translate-x-1/2"
                  >
                    {bursts.map((burst) => (
                      <span
                        key={burst.id}
                        className="emoji-burst absolute bottom-2 left-1/2 text-4xl"
                        style={
                          {
                            marginLeft: `${(burst.drift - 20) * 1.1}px`,
                            '--drift': `${burst.drift}px`,
                          } as React.CSSProperties
                        }
                      >
                        {burst.emoji}
                      </span>
                    ))}
                  </div>
                  {QUICK_EMOJI.map((item) => (
                    <button
                      key={item.emoji}
                      type="button"
                      onClick={() => sendEmoji(item.emoji, item.drift)}
                      aria-label={`Send ${item.emoji}`}
                      className="emoji-chip grid size-11 place-items-center rounded-full border border-line bg-surface/70 text-2xl backdrop-blur-sm sm:size-12 sm:text-[26px]"
                    >
                      {item.emoji}
                    </button>
                  ))}
                </motion.div>
              </div>
            </div>

            <motion.button
              type="button"
              onClick={finish}
              className="absolute bottom-7 right-7 rounded-full border border-line px-4 py-2 text-[13px] uppercase tracking-[0.16em] text-muted transition-colors duration-500 hover:text-text"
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
