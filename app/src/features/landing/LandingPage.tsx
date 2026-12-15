import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { AuthScreen } from '../auth/AuthScreen';
import { HushMark, HushWord } from '../../components/Brand';

const INTRO_KEY = 'hush-seen-intro';
const FLOW = [0.65, 0, 0.35, 1] as const;

const clayPoints = [
  { title: 'One account', body: 'Your name stays behind the door.' },
  { title: 'A new mask', body: 'Every room gives you a new name.' },
  { title: 'No notes', body: 'Nothing is kept for later.' },
];

/**
 * The landing page. It plays one short story, then hands over to the sign-in
 * form: the mark floats on the left, the form slides in from the right.
 */
export function LandingPage({ resetToken }: { resetToken?: string }) {
  const reduced = useReducedMotion() ?? false;
  const [stage, setStage] = useState(0);
  const [showIntro, setShowIntro] = useState(() => {
    if (typeof window === 'undefined') return false;
    if (new URLSearchParams(location.search).get('reset')) return false;
    return sessionStorage.getItem(INTRO_KEY) !== '1';
  });

  const finish = useCallback(() => {
    try {
      sessionStorage.setItem(INTRO_KEY, '1');
    } catch {
      /* private mode: just play it again next time */
    }
    setShowIntro(false);
  }, []);

  useEffect(() => {
    if (!showIntro) return;
    if (reduced) {
      finish();
      return;
    }
    const timers = [
      window.setTimeout(() => setStage(1), 780),
      window.setTimeout(() => setStage(2), 1620),
      window.setTimeout(() => setStage(3), 2380),
      window.setTimeout(() => finish(), 4250),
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
            className="fixed inset-0 z-30 grid place-items-center overflow-hidden bg-bg px-6"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 1.015, filter: 'blur(10px)' }}
            transition={{ duration: 0.8, ease: FLOW }}
          >
            <motion.div
              aria-hidden
              className="accent-halo pointer-events-none absolute size-[min(120vw,760px)] rounded-full blur-3xl"
              initial={{ opacity: 0, scale: 0.7 }}
              animate={{ opacity: 0.55, scale: 1 }}
              transition={{ duration: 2.2, ease: FLOW }}
            />

            <div className="relative flex w-full max-w-[560px] flex-col items-center text-center">
              <motion.div
                initial={{ opacity: 0, scale: 0.55, rotate: -10 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                transition={{ duration: 1.2, ease: FLOW }}
              >
                <HushMark className="size-[96px] sm:size-[116px]" glow />
              </motion.div>

              <div className="word-glow mt-7">
                <HushWord
                  animate
                  delay={0.85}
                  className="display text-[clamp(3.4rem,13vw,5.4rem)] font-semibold leading-[0.9] tracking-[-0.045em]"
                />
              </div>

              <motion.p
                className="mt-6 max-w-[34ch] text-[15px] leading-relaxed text-muted"
                initial={{ opacity: 0, y: 14 }}
                animate={stage >= 1 ? { opacity: 1, y: 0 } : { opacity: 0, y: 14 }}
                transition={{ duration: 0.9, ease: FLOW }}
              >
                A quiet place to talk without your name. Make one account. In every room you
                wear a new mask. Your mail stays hidden.
              </motion.p>

              <motion.ul
                className="mt-9 flex flex-wrap items-center justify-center gap-2.5"
                initial={{ opacity: 0 }}
                animate={stage >= 2 ? { opacity: 1 } : { opacity: 0 }}
                transition={{ duration: 0.7, ease: FLOW }}
              >
                {clayPoints.map((point, index) => (
                  <motion.li
                    key={point.title}
                    className="clay px-4 py-2.5 text-[12px] font-medium text-text"
                    initial={{ opacity: 0, y: 16, scale: 0.94 }}
                    animate={
                      stage >= 2 ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 16, scale: 0.94 }
                    }
                    transition={{ duration: 0.8, delay: index * 0.12, ease: FLOW }}
                  >
                    {point.title}
                  </motion.li>
                ))}
              </motion.ul>
            </div>

            <motion.button
              type="button"
              onClick={finish}
              className="absolute bottom-7 right-7 rounded-full border border-line px-4 py-2 text-[11px] uppercase tracking-[0.16em] text-muted transition-colors duration-500 hover:text-text"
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
