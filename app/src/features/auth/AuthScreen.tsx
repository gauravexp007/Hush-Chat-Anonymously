import { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  AtSign,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  Smartphone,
  UserRound,
} from 'lucide-react';
import { api, ApiError, DEMO_LOGIN } from '../../lib/api';
import { useSession } from '../../lib/session';
import { clearRemembered, getRemembered, type Remembered } from '../../lib/remember';
import { GoogleError, googleIdToken } from '../../lib/google';
import { HushMark, HushWord } from '../../components/Brand';
import { cn } from '../../lib/cn';

type Mode = 'signin' | 'signup' | 'signupcode' | 'googlename' | 'forgot' | 'reset';

const FLOW_EASE: [number, number, number, number] = [0.65, 0, 0.35, 1];

/* Lines under the big logo. They change by themselves, one by one. */
const SHOW_LINES = [
  'Talk like nobody is keeping notes.',
  'One account, and a new mask in every room.',
  'Your mail stays hidden from everyone.',
  'Make a room, share the code, and talk.',
  'Clubs are open. Your name is not.',
];

function RotatingLines({ reduced }: { reduced: boolean }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (reduced) return;
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % SHOW_LINES.length);
    }, 3800);
    return () => window.clearInterval(timer);
  }, [reduced]);

  return (
    <div className="relative mx-auto mt-5 h-[2.9em] w-full max-w-[46ch] text-[17.5px] leading-snug text-muted">
      <AnimatePresence mode="wait" initial={false}>
        <motion.p
          key={index}
          initial={reduced ? false : { opacity: 0, y: 8, filter: 'blur(4px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, y: -8, filter: 'blur(4px)' }}
          transition={{ duration: 0.55, ease: FLOW_EASE }}
          className="luxe absolute inset-x-0 top-0"
        >
          {SHOW_LINES[index]}
        </motion.p>
      </AnimatePresence>
    </div>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 18 18" width="16" height="16" aria-hidden>
      <path
        fill="#4285F4"
        d="M17.6 9.2c0-.6-.1-1.2-.2-1.8H9v3.4h4.8a4.1 4.1 0 0 1-1.8 2.7v2.2h2.9c1.7-1.6 2.7-3.9 2.7-6.5Z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.4 0 4.5-.8 6-2.3l-2.9-2.2c-.8.5-1.8.9-3.1.9a5.4 5.4 0 0 1-5.1-3.7H1v2.3A9 9 0 0 0 9 18Z"
      />
      <path fill="#FBBC05" d="M3.9 10.7a5.4 5.4 0 0 1 0-3.4V5H1a9 9 0 0 0 0 8l2.9-2.3Z" />
      <path
        fill="#EA4335"
        d="M9 3.6c1.3 0 2.5.5 3.4 1.3l2.6-2.6A9 9 0 0 0 1 5l2.9 2.3A5.4 5.4 0 0 1 9 3.6Z"
      />
    </svg>
  );
}

const inputClass =
  'h-11 w-full rounded-full border border-line bg-bg/40 px-4 text-[17px] text-text placeholder:text-muted/80 transition-colors duration-150 focus:border-accent/70 focus:outline-none focus-visible:outline-none';

const labelClass = 'text-[14px] font-medium text-text';

function Field({
  label,
  hint,
  error,
  children,
  htmlFor,
}: {
  label: string;
  hint?: string;
  error?: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className={labelClass}>
        {label}
      </label>
      {children}
      {error ? (
        <p role="alert" className="text-[13px] leading-snug text-alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-[13px] leading-snug text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

function PasswordInput({
  id,
  value,
  onChange,
  placeholder = 'At least 8 characters',
  autoComplete = 'current-password',
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoComplete?: string;
}) {
  const [shown, setShown] = useState(false);
  return (
    <div className="relative">
      <input
        id={id}
        type={shown ? 'text' : 'password'}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        className={cn(inputClass, 'pr-11')}
        required
        minLength={8}
      />
      <button
        type="button"
        onClick={() => setShown((v) => !v)}
        aria-label={shown ? 'Hide password' : 'Show password'}
        className="absolute right-1 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full text-muted transition-colors duration-150 hover:text-text"
      >
        {shown ? <EyeOff size={17} strokeWidth={1.8} /> : <Eye size={17} strokeWidth={1.8} />}
      </button>
    </div>
  );
}

function errorText(error: unknown) {
  if (error instanceof ApiError) return error.message;
  if (error instanceof GoogleError) return error.message;
  return 'The server did not answer. Check your connection and try again.';
}

export function AuthScreen({
  initialMode = 'signin',
  resetToken,
  onDone,
  enter = true,
}: {
  initialMode?: Mode;
  resetToken?: string;
  onDone?: () => void;
  enter?: boolean;
}) {
  const { signIn, signInOneTap, forgetOneTap, signUpStart, signUpVerify, signInGoogle, adopt } =
    useSession();
  const reduced = useReducedMotion();
  const [mode, setMode] = useState<Mode>(resetToken ? 'reset' : initialMode);
  const [saved, setSaved] = useState<Remembered | null>(() => getRemembered());
  const [oneTapBusy, setOneTapBusy] = useState(false);
  const [googleToken, setGoogleToken] = useState('');
  const [googleEmail, setGoogleEmail] = useState('');
  const [username, setUsername] = useState(() => getRemembered()?.username ?? '');
  const [contact, setContact] = useState('');
  const [code, setCode] = useState('');
  const [ticket, setTicket] = useState<{
    contact: string;
    kind: 'email' | 'phone';
    sent: boolean;
    devCode?: string | null;
  } | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [check, setCheck] = useState<{ available: boolean; reason: string } | null>(null);
  const [checking, setChecking] = useState(false);
  const [mail, setMail] = useState<{ mailSent: boolean; devLink?: string } | null>(null);
  const [done, setDone] = useState('');
  const usernameId = useId();
  const contactId = useId();
  const codeId = useId();
  const emailId = useId();
  const passwordId = useId();
  const confirmId = useId();
  const debounce = useRef<number | null>(null);

  useEffect(() => {
    if (mode !== 'signup' && mode !== 'googlename') return;
    const name = username.trim().toLowerCase();
    if (name.length < 3) {
      setCheck(null);
      return;
    }
    setChecking(true);
    if (debounce.current) window.clearTimeout(debounce.current);
    debounce.current = window.setTimeout(() => {
      api
        .checkUsername(name)
        .then(setCheck)
        .catch(() => setCheck(null))
        .finally(() => setChecking(false));
    }, 380);
    return () => {
      if (debounce.current) window.clearTimeout(debounce.current);
    };
  }, [username, mode]);

  function switchMode(next: Mode) {
    setMode(next);
    setError('');
    setMail(null);
    setDone('');
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    if ((mode === 'signup' || mode === 'googlename') && password.length < 8) {
      setError('Use at least 8 characters.');
      return;
    }
    if (mode === 'signup' && contact.trim().length < 3) {
      setError('Give a Gmail address or a phone number.');
      return;
    }
    if (mode === 'signupcode' && code.length !== 6) {
      setError('Type the 6 digits of the code.');
      return;
    }
    if (mode === 'reset' && password !== confirm) {
      setError('The two passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      if (mode === 'signin') {
        await signIn(username.trim().toLowerCase(), password);
        onDone?.();
      } else if (mode === 'signup') {
        if (check && !check.available) {
          setError(check.reason || 'That name is taken.');
          return;
        }
        const res = await signUpStart({
          contact: contact.trim(),
          username: username.trim().toLowerCase(),
          password,
        });
        setTicket(res);
        setCode('');
        setMode('signupcode');
      } else if (mode === 'signupcode' && ticket) {
        await signUpVerify(ticket.contact, code);
        onDone?.();
      } else if (mode === 'googlename' && googleToken) {
        const res = await signInGoogle(googleToken, username.trim().toLowerCase(), password);
        if (res) {
          setError('That name is taken. Try another one.');
          return;
        }
        onDone?.();
      } else if (mode === 'forgot') {
        const res = await api.forgot(email.trim());
        setMail({ mailSent: Boolean(res.mailSent), devLink: res.devLink });
      } else if (mode === 'reset' && resetToken) {
        const res = await api.reset({ token: resetToken, password });
        adopt(res.token, res.user, res.deviceToken);
        history.replaceState({}, '', location.pathname);
        onDone?.();
      }
    } catch (caught) {
      setError(errorText(caught));
    } finally {
      setBusy(false);
    }
  }

  async function useGoogle() {
    setError('');
    setBusy(true);
    try {
      const token = await googleIdToken();
      setGoogleToken(token);
      const res = await signInGoogle(token);
      if (res) {
        setGoogleEmail(res.email);
        setUsername('');
        setMode('googlename');
      } else {
        onDone?.();
      }
    } catch (caught) {
      setError(errorText(caught));
    } finally {
      setBusy(false);
    }
  }

  async function useOneTap() {
    setError('');
    setOneTapBusy(true);
    try {
      await signInOneTap();
      onDone?.();
    } catch (caught) {
      // Only a dead key is dropped. A sleeping server keeps the saved account.
      if (caught instanceof ApiError && caught.status === 401) {
        clearRemembered();
        setSaved(null);
      }
      setError(errorText(caught));
    } finally {
      setOneTapBusy(false);
    }
  }

  async function useAnother() {
    setError('');
    await forgetOneTap();
    setSaved(null);
    setUsername('');
    setPassword('');
  }

  async function useDemo() {
    setBusy(true);
    setError('');
    try {
      await signIn(DEMO_LOGIN.username, DEMO_LOGIN.password, false);
      onDone?.();
    } catch (caught) {
      setError(errorText(caught));
    } finally {
      setBusy(false);
    }
  }

  const heading =
    mode === 'signin'
      ? 'Welcome back'
      : mode === 'signup'
        ? 'Pick a name'
        : mode === 'signupcode'
          ? 'Enter the code'
          : mode === 'googlename'
            ? 'Pick a name'
            : mode === 'forgot'
              ? 'Get back in'
              : 'Set a new password';

  const sub =
    mode === 'signin'
      ? 'Sign in with your username.'
      : mode === 'signup'
        ? 'Give a Gmail address or a phone number. We send one code.'
        : mode === 'signupcode'
          ? 'This code works one time and ends in 10 minutes.'
          : mode === 'googlename'
            ? `Google knows you as ${googleEmail || 'a new friend'}. Pick the username only you see, and a password. You can then sign in with them, even without Google.`
            : mode === 'forgot'
              ? 'We send a reset link to the email on your account.'
              : 'This link works once. Choose a new password and sign in.';

  return (
    <div className="grid min-h-dvh bg-bg text-text lg:grid-cols-[1.05fr_1fr]">
      <motion.aside
        initial={reduced ? { opacity: 0 } : { opacity: 0, x: -34 }}
        animate={
          enter
            ? { opacity: 1, x: 0 }
            : reduced
              ? { opacity: 0 }
              : { opacity: 0, x: -34 }
        }
        transition={{ duration: 0.95, delay: enter ? 0.1 : 0, ease: FLOW_EASE }}
        className="relative hidden flex-col overflow-hidden border-r border-line bg-surface p-10 lg:flex xl:p-14"
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.6]"
          style={{
            backgroundImage:
              'radial-gradient(ellipse 70% 50% at 10% 0%, color-mix(in srgb, var(--accent) 20%, transparent), transparent 72%), radial-gradient(ellipse 60% 60% at 100% 100%, color-mix(in srgb, var(--accent) 12%, transparent), transparent 72%)',
          }}
        />
        <div className="relative flex items-center gap-2.5">
          <HushMark className="size-9" />
          <span className="luxe-word luxe-letter text-[38px] leading-none">hush</span>
        </div>

        <div className="relative flex flex-1 flex-col items-center justify-center py-8 text-center">
          <div
            aria-hidden
            className="accent-halo pointer-events-none absolute size-[420px] max-w-full rounded-full blur-3xl"
          />
          <div className={cn('relative w-full', reduced ? undefined : 'mark-drift')}>
            <HushMark className="mx-auto size-[128px] xl:size-[152px]" glow />
            <div className="word-glow mt-6">
              <HushWord
                animate
                delay={0.55}
                letterClassName="luxe-letter"
                className="luxe-word font-light leading-[0.85]"
                size="clamp(5.8rem, 8.4vw, 7.9rem)"
              />
            </div>
            <RotatingLines reduced={Boolean(reduced)} />
          </div>
        </div>
      </motion.aside>

      <motion.main
        initial={reduced ? { opacity: 0 } : { opacity: 0, x: 38 }}
        animate={
          enter ? { opacity: 1, x: 0 } : reduced ? { opacity: 0 } : { opacity: 0, x: 38 }
        }
        transition={{ duration: 0.95, delay: enter ? 0.3 : 0, ease: FLOW_EASE }}
        className="flex min-h-dvh flex-col justify-center px-5 py-8 sm:px-10 lg:px-8 xl:px-12"
      >
        <div className="mx-auto w-full max-w-[392px] lg:max-w-[404px] lg:rounded-[26px] lg:border lg:border-line lg:bg-surface/70 lg:px-7 lg:py-8 lg:shadow-[0_28px_70px_-34px_rgba(0,0,0,0.55)]"
        >
          <div className="mb-9 flex items-center gap-2.5 lg:hidden">
            <HushMark className="size-9" />
            <span className="luxe-word luxe-letter text-[36px] leading-none">hush</span>
          </div>

          <motion.div
            key={mode}
            initial={reduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 30 }}
          >
            <h2 className="display text-[30px] font-semibold leading-tight">{heading}</h2>
            <p className="mt-1.5 text-[16px] leading-relaxed text-muted">{sub}</p>

            {done ? (
              <div className="mt-7 flex items-start gap-3 rounded-md border border-line bg-surface p-4">
                <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-accent text-accent-ink">
                  <Check size={13} strokeWidth={3} />
                </span>
                <p className="text-[16px] leading-relaxed text-text">{done}</p>
              </div>
            ) : mode === 'forgot' && mail ? (
              <div className="mt-7 rounded-md border border-line bg-surface p-4">
                <p className="text-[16px] text-text">
                  {mail.mailSent
                    ? 'The link is on its way. It expires in 30 minutes and works once.'
                    : 'No mail server is set up on this install, so here is the link.'}
                </p>
                {mail.devLink ? (
                  <a
                    href={mail.devLink}
                    className="accent-grad mt-3 inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-[14px] font-semibold text-accent-ink"
                  >
                    <KeyRound size={14} strokeWidth={2.2} />
                    Open the reset link
                  </a>
                ) : null}
              </div>
            ) : (
              <>
                {mode === 'signin' && saved ? (
                  <div className="mt-7 rounded-2xl border border-line bg-surface p-4">
                    <p className="text-[16px] leading-snug text-text">
                      You used <span className="font-semibold">{saved.username}</span> here.
                    </p>
                    <button
                      type="button"
                      onClick={useOneTap}
                      disabled={oneTapBusy || busy}
                      className="press accent-grad mt-3 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full px-4 text-[16px] font-semibold text-accent-ink disabled:opacity-50"
                    >
                      {oneTapBusy ? (
                        <Loader2 size={17} strokeWidth={2.2} className="animate-spin" />
                      ) : (
                        <>
                          Continue as {saved.username}
                          <ArrowRight size={16} strokeWidth={2.2} />
                        </>
                      )}
                    </button>
                  </div>
                ) : null}

                {mode === 'signin' || mode === 'signup' ? (
                  <div className={saved && mode === 'signin' ? 'mt-4' : 'mt-7'}>
                    <button
                      type="button"
                      onClick={useGoogle}
                      disabled={busy}
                      className="press flex h-11 w-full items-center justify-center gap-2.5 rounded-full border border-line bg-surface px-4 text-[16px] font-semibold text-text transition-colors duration-150 hover:border-accent/60 disabled:opacity-50"
                    >
                      <GoogleMark />
                      Continue with Google
                    </button>
                    <div className="mt-4 flex items-center gap-3 text-[13px] uppercase tracking-[0.14em] text-muted">
                      <span className="h-px flex-1 bg-line" />
                      or
                      <span className="h-px flex-1 bg-line" />
                    </div>
                  </div>
                ) : null}

                <form className="mt-7 flex flex-col gap-4" onSubmit={submit} noValidate>
                {mode === 'signin' || mode === 'signup' || mode === 'googlename' ? (
                  <Field
                    label="Username"
                    htmlFor={usernameId}
                    error={
                      mode !== 'signin' && username.length >= 3 && check && !check.available
                        ? check.reason
                        : undefined
                    }
                    hint={
                      mode !== 'signin'
                        ? checking
                          ? 'Checking that name…'
                          : check?.available
                            ? 'That name is free.'
                            : 'Letters, numbers, - and _. This is the name only you see.'
                        : undefined
                    }
                  >
                    <div className="relative">
                      <UserRound
                        size={16}
                        strokeWidth={1.8}
                        aria-hidden
                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                      />
                      <input
                        id={usernameId}
                        value={username}
                        onChange={(event) => setUsername(event.target.value)}
                        autoComplete="username"
                        autoCapitalize="none"
                        spellCheck={false}
                        placeholder="Your username"
                        className={cn(inputClass, 'pl-9')}
                        required
                        minLength={3}
                        maxLength={24}
                        onKeyDown={(event) => {
                          // At sign-in, Enter moves on to the password, never sends.
                          if (event.key === 'Enter' && mode === 'signin') {
                            event.preventDefault();
                            document.getElementById(passwordId)?.focus();
                          }
                        }}
                      />
                      {mode !== 'signin' && check?.available ? (
                        <Check
                          size={15}
                          strokeWidth={2.6}
                          aria-hidden
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-accent"
                        />
                      ) : null}
                    </div>
                  </Field>
                ) : null}

                {mode === 'signup' ? (
                  <>
                    <Field
                      label="Gmail or phone number"
                      htmlFor={contactId}
                      hint="We send one code here, at sign-up only."
                    >
                      <div className="relative">
                        <Smartphone
                          size={16}
                          strokeWidth={1.8}
                          aria-hidden
                          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                        />
                        <input
                          id={contactId}
                          value={contact}
                          onChange={(event) => setContact(event.target.value)}
                          autoComplete="email"
                          autoCapitalize="none"
                          spellCheck={false}
                          placeholder="you@gmail.com or +91 98765 43210"
                          className={cn(inputClass, 'pl-9')}
                          required
                        />
                      </div>
                    </Field>
                    <p className="flex items-start gap-1.5 text-[13px] leading-snug text-accent">
                      <ShieldCheck size={13} strokeWidth={2} className="mt-px shrink-0" />
                      Your mail stays hidden.
                    </p>
                  </>
                ) : null}

                {mode === 'signupcode' ? (
                  <>
                    <div className="rounded-md border border-line bg-surface p-4">
                      <p className="text-[16px] leading-relaxed text-text">
                        {ticket?.sent
                          ? `The code is on its way to ${ticket.contact}.`
                          : ticket?.kind === 'phone'
                            ? 'SMS is not set up on this server, so your code shows here.'
                            : 'Mail is not set up on this server, so your code shows here.'}
                      </p>
                      {ticket?.devCode ? (
                        <p className="display mt-2 text-3xl font-semibold tracking-[0.3em] text-accent">
                          {ticket.devCode}
                        </p>
                      ) : null}
                    </div>
                    <Field label="The 6-digit code" htmlFor={codeId}>
                      <input
                        id={codeId}
                        value={code}
                        onChange={(event) =>
                          setCode(event.target.value.replace(/[^0-9]/g, '').slice(0, 6))
                        }
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        placeholder="000000"
                        className={cn(inputClass, 'text-center font-mono tracking-[0.4em]')}
                        required
                      />
                    </Field>
                  </>
                ) : null}

                {mode === 'forgot' ? (
                  <Field
                    label="Email"
                    htmlFor={emailId}
                    hint="Only used to reset your password. Never shown in a room."
                  >
                    <div className="relative">
                      <AtSign
                        size={16}
                        strokeWidth={1.8}
                        aria-hidden
                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                      />
                      <input
                        id={emailId}
                        type="email"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        autoComplete="email"
                        placeholder="you@example.com"
                        className={cn(inputClass, 'pl-9')}
                        required
                      />
                    </div>
                  </Field>
                ) : null}

                {mode !== 'forgot' && mode !== 'signupcode' ? (
                  <Field
                    label={mode === 'reset' ? 'New password' : 'Password'}
                    htmlFor={passwordId}
                    hint={
                      mode === 'signup' || mode === 'reset' || mode === 'googlename'
                        ? 'At least 8 characters. You use it to sign in later.'
                        : undefined
                    }
                  >
                    <div className="relative">
                      <Lock
                        size={16}
                        strokeWidth={1.8}
                        aria-hidden
                        className="pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 text-muted"
                      />
                      <div className="[&_input]:pl-9">
                        <PasswordInput
                          id={passwordId}
                          value={password}
                          onChange={setPassword}
                          placeholder={
                            mode === 'signin' ? 'Your password' : 'At least 8 characters'
                          }
                          autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                        />
                      </div>
                    </div>
                  </Field>
                ) : null}

                {mode === 'reset' ? (
                  <Field label="Repeat the password" htmlFor={confirmId}>
                    <PasswordInput
                      id={confirmId}
                      value={confirm}
                      onChange={setConfirm}
                      autoComplete="new-password"
                      placeholder="Same again"
                    />
                  </Field>
                ) : null}

                {error ? (
                  <p role="alert" className="text-[14px] leading-snug text-alert">
                    {error}
                  </p>
                ) : null}

                <button
                  type="submit"
                  disabled={busy}
                  className="mt-1 inline-flex h-11 items-center justify-center gap-2 rounded-full accent-grad px-4 text-[16px] font-semibold text-accent-ink active:scale-[0.98] disabled:opacity-50"
                >
                  {busy ? (
                    <Loader2 size={17} strokeWidth={2.2} className="animate-spin" />
                  ) : (
                    <>
                      {mode === 'signin'
                        ? 'Sign in'
                        : mode === 'signup'
                          ? 'Send the code'
                          : mode === 'signupcode' || mode === 'googlename'
                            ? 'Create the account'
                            : mode === 'forgot'
                              ? 'Send the reset link'
                              : 'Save and sign in'}
                      <ArrowRight size={16} strokeWidth={2.2} />
                    </>
                  )}
                </button>
                </form>

                {mode === 'signin' && saved ? (
                  <button
                    type="button"
                    onClick={useAnother}
                    disabled={oneTapBusy || busy}
                    className="press mt-3 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border border-line bg-surface2 text-[16px] font-medium text-text transition-colors duration-150 hover:bg-surface disabled:opacity-50"
                  >
                    <UserRound size={16} strokeWidth={2} />
                    Use another account
                  </button>
                ) : null}
              </>
            )}

            {mode === 'signin' ? (
              <div className="mt-5 flex items-center justify-between text-[14px]">
                <button
                  type="button"
                  onClick={() => switchMode('forgot')}
                  className="text-muted underline-offset-4 transition-colors duration-150 hover:text-text hover:underline"
                >
                  Forgot the password?
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className="font-medium text-text underline-offset-4 hover:underline"
                >
                  Create an account
                </button>
              </div>
            ) : null}

            {mode === 'signup' ? (
              <p className="mt-5 text-[14px] text-muted">
                Already have one?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('signin')}
                  className="font-medium text-text underline-offset-4 hover:underline"
                >
                  Sign in
                </button>
              </p>
            ) : null}

            {mode === 'signupcode' ? (
              <p className="mt-5 text-[14px] text-muted">
                Wrong details or no code?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className="font-medium text-text underline-offset-4 hover:underline"
                >
                  Start again
                </button>
              </p>
            ) : null}

            {mode === 'googlename' ? (
              <p className="mt-5 text-[14px] text-muted">
                Not you?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('signin')}
                  className="font-medium text-text underline-offset-4 hover:underline"
                >
                  Back to sign in
                </button>
              </p>
            ) : null}

            {mode === 'forgot' ? (
              <p className="mt-5 text-[14px] text-muted">
                Remembered it?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('signin')}
                  className="font-medium text-text underline-offset-4 hover:underline"
                >
                  Back to sign in
                </button>
              </p>
            ) : null}

            {mode === 'signin' ? (
              <div className="mt-9 border-t border-line pt-5">
                <p className="text-[13px] text-muted">
                  Demo: <span className="font-mono text-text">host</span> /{' '}
                  <span className="font-mono text-text">{DEMO_LOGIN.password}</span>
                </p>
                <button
                  type="button"
                  onClick={useDemo}
                  disabled={busy}
                  className="mt-2 inline-flex items-center gap-1.5 text-[14px] font-medium text-text underline-offset-4 hover:underline disabled:opacity-50"
                >
                  <Mail size={13} strokeWidth={2} />
                  Open the demo club
                </button>
              </div>
            ) : null}
          </motion.div>
        </div>
      </motion.main>
    </div>
  );
}
