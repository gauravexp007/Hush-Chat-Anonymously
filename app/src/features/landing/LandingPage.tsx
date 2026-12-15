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

  const finish = useCallback(() => setShowIntro(false), []);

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
      window.setTimeout(() => finish(), 7400),
    ];
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [showIntro, reduced, finish]);

  useEffect(() => {
    if (!showIntro || stage < 3) return;
    const id = window.setInterval(() => setPoint((n) => (n + 1) % points.length), POINT_MS);
    return () => window.clearInterval(id);
  }, [showIntro, stage]);

  return (
    <>
      <AuthScreen resetToken={resetToken} enter={!showIntro} />

      <AnimatePresence>
        {showIntro ? (
          <motion.div
            key="intro"
            className="fixed inset-0 z-30 overflow-hidden bg-bg px-6"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 1.015, filter: 'blur(10px)' }}
            transition={{ duration: 0.9, ease: FLOW }}
          >
            <motion.div
              aria-hidden
              className="accent-halo pointer-events-none absolute left-1/2 top-1/2 size-[min(160vw,1120px)] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl"
              initial={{ opacity: 0, scale: 0.7 }}
              animate={{ opacity: 0.62, scale: 1 }}
              transition={{ duration: 3.4, ease: FLOW }}
            />

            <div aria-hidden className="pointer-events-none absolute inset-0 hidden sm:block">
              <span className="clay-orb left-[9%] top-[16%] size-24" />
              <span className="clay-orb right-[11%] top-[24%] size-16" />
              <span className="clay-orb bottom-[15%] left-[17%] size-12" />
              <span className="clay-orb bottom-[21%] right-[15%] size-20" />
            </div>

            <div className="relative grid h-full place-items-center">
              <div className="flex w-full max-w-[660px] flex-col items-center text-center">
                <motion.div
                  initial={{ opacity: 0, scale: 0.42, rotate: -14 }}
                  animate={{ opacity: 1, scale: 1, rotate: 0 }}
                  transition={{ duration: 2.6, ease: FLOW }}
                >
                  <div className={reduced ? undefined : 'mark-drift'}>
                    <HushMark className="size-[104px] sm:size-[132px]" glow />
                  </div>
                </motion.div>

                <div className="word-glow mt-8">
                  <HushWord
                    animate
                    delay={1.1}
                    letterClassName="luxe-letter"
                    className="luxe-word text-[clamp(4.2rem,17vw,7.6rem)] font-light leading-[0.82]"
                  />
                </div>

                <motion.p
                  className="mt-6 max-w-[36ch] text-[14.5px] leading-relaxed text-muted"
                  initial={{ opacity: 0, y: 16 }}
                  animate={stage >= 2 ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 }}
                  transition={{ duration: 1.1, ease: FLOW }}
                >
                  A quiet place to talk without your name. One account, and a new mask in every
                  room. Your mail stays hidden.
                </motion.p>

                <div className="relative mt-9 flex min-h-[78px] w-full items-center justify-center">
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
                        <p className="luxe-label">{points[point].label}</p>
                        <p className="luxe-line mt-2">{points[point].line}</p>
                      </motion.div>
                    ) : null}
                  </AnimatePresence>
                </div>
              </div>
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
