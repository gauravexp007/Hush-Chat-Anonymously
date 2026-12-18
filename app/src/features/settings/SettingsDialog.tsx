import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Ban,
  Check,
  ChevronDown,
  Copy,
  KeyRound,
  Loader2,
  LogOut,
  Palette,
  ShieldOff,
  Trash2,
  UserRound,
  X,
} from 'lucide-react';
import { IconButton } from '../../components/ui/IconButton';
import { Avatar } from '../../components/ui/Avatar';
import { api, ApiError } from '../../lib/api';
import { useSession } from '../../lib/session';
import { usePrefs } from '../../lib/prefs';
import { THEMES } from '../../lib/themes';
import { WALLPAPERS, wallpaperById, type Wallpaper, type WallpaperId } from '../../lib/wallpaper';
import { cn } from '../../lib/cn';
import type { ThemeName } from '../../lib/types';

const GROUPS: Array<Wallpaper['group']> = ['Plain', 'Gradients', 'Patterns', 'Textures'];

const field =
  'h-10 w-full rounded-full border border-line bg-bg/40 px-4 text-[16px] text-text placeholder:text-muted transition-colors duration-150 focus:border-accent/70 focus:outline-none focus-visible:outline-none';

const card = 'rounded-lg border border-line bg-surface/85 p-4 backdrop-blur-sm';

interface Props {
  open: boolean;
  onClose: () => void;
  theme: ThemeName;
  onTheme: (theme: ThemeName) => void;
  /** Show a theme at once, without saving it. */
  onPreviewTheme: (theme: ThemeName | null) => void;
  wallpaper: WallpaperId;
  onWallpaper: (id: WallpaperId) => void;
  notify: (text: string) => void;
  onRoomsChanged?: () => void;
}

export function WallpaperSwatch({ item }: { item: Wallpaper }) {
  return (
    <span
      aria-hidden
      className="absolute inset-0"
      style={{
        backgroundColor: item.base,
        backgroundImage: item.css,
        backgroundSize: item.size,
      }}
    />
  );
}

function BackgroundDropdown({
  value,
  onChange,
  theme,
}: {
  value: WallpaperId;
  onChange: (id: WallpaperId) => void;
  theme: ThemeName;
}) {
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState<React.CSSProperties | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const current = wallpaperById(value);

  function toggle() {
    if (open) {
      setOpen(false);
      return;
    }
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    // Use the free space in the window. Open up when the button sits low.
    const below = window.innerHeight - rect.bottom - 16;
    const above = rect.top - 16;
    const up = below < 300 && above > below;
    setMenu({
      left: rect.left,
      width: rect.width,
      ...(up
        ? { bottom: window.innerHeight - rect.top + 8 }
        : { top: rect.bottom + 8 }),
      maxHeight: Math.min(330, Math.max(170, Math.floor(up ? above : below))),
    });
    setOpen(true);
  }

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!wrapRef.current?.contains(target) && !panelRef.current?.contains(target)) close();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      close();
    };
    const onScroll = (event: Event) => {
      if (panelRef.current?.contains(event.target as Node)) return;
      close();
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', close);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className="relative mt-2">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={toggle}
        className="flex w-full items-center gap-3 rounded-[18px] border border-line bg-bg/40 p-2 text-left transition-colors duration-150 hover:border-accent/50 focus:border-accent/70 focus:outline-none focus-visible:outline-none"
      >
        <span className="relative block h-11 w-16 shrink-0 overflow-hidden rounded-[12px] border border-line/60">
          <WallpaperSwatch item={current} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-medium text-text">
            {current.label}
          </span>
          <span className="block truncate text-[12px] uppercase tracking-[0.14em] text-muted">
            {current.group}
          </span>
        </span>
        <ChevronDown
          size={17}
          strokeWidth={2}
          className={cn(
            'mr-1 shrink-0 text-muted transition-transform duration-200',
            open && 'rotate-180',
          )}
        />
      </button>

      {createPortal(
        <AnimatePresence>
          {open ? (
            <motion.div
              ref={panelRef}
            style={menu ?? undefined}
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            role="listbox"
            aria-label="Chat background"
            data-theme={theme}
            className="scroll-thin fixed z-[70] overflow-y-auto overscroll-contain rounded-[20px] border border-line bg-surface p-2 shadow-[0_24px_60px_-24px_rgb(var(--shadow-ink)/0.7)]"
          >
            {GROUPS.map((group) => (
              <div key={group} className="mb-1 last:mb-0">
                <p className="px-2 pb-1 pt-2 text-[11px] font-medium uppercase tracking-[0.16em] text-muted">
                  {group}
                </p>
                {WALLPAPERS.filter((item) => item.group === group).map((item) => {
                  const active = item.id === value;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="option"
                      aria-selected={active}
                      onClick={() => {
                        onChange(item.id);
                        setOpen(false);
                      }}
                      className={cn(
                        'flex w-full items-center gap-3 rounded-[14px] px-2 py-1.5 text-left transition-colors duration-150',
                        active
                          ? 'bg-accent/15 text-text'
                          : 'text-muted hover:bg-surface2/80 hover:text-text',
                      )}
                    >
                      <span className="relative block h-9 w-14 shrink-0 overflow-hidden rounded-[10px] border border-line/60">
                        <WallpaperSwatch item={item} />
                      </span>
                      <span className="min-w-0 flex-1 truncate text-[14px] font-medium">
                        {item.label}
                      </span>
                      {active ? (
                        <Check size={15} strokeWidth={2.8} className="shrink-0 text-accent" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            ))}
            </motion.div>
          ) : null}
        </AnimatePresence>,
        document.body,
      )}
    </div>
  );
}

function Toggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-3 py-2.5">
      <div className="min-w-0">
        <p className="text-[14px] font-medium text-text">{label}</p>
        <p className="mt-0.5 text-[13px] leading-snug text-muted">{hint}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={cn(
          'mt-0.5 inline-flex h-6 w-11 shrink-0 items-center overflow-hidden rounded-full border p-[3px] transition-colors duration-200',
          checked ? 'border-accent bg-accent' : 'border-line bg-surface2',
        )}
      >
        <span
          aria-hidden
          className={cn(
            'block size-[18px] shrink-0 rounded-full bg-surface shadow-sm transition-transform duration-200 ease-[cubic-bezier(.16,1,.3,1)]',
            checked ? 'translate-x-[18px]' : 'translate-x-0',
          )}
        />
      </button>
    </div>
  );
}

export function SettingsDialog({
  open,
  onClose,
  theme,
  onTheme,
  onPreviewTheme,
  wallpaper,
  onWallpaper,
  notify,
  onRoomsChanged,
}: Props) {
  const { user, signOut, forgetOneTap, updateUser } = useSession();
  const [prefs, setPrefs] = usePrefs();
  const [blocked, setBlocked] = useState<Array<{ id: string; mask: string; color: string }>>([]);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [pwError, setPwError] = useState('');
  const [wipeOpen, setWipeOpen] = useState(false);
  const [wipeWord, setWipeWord] = useState('');
  const [wipeBusy, setWipeBusy] = useState(false);
  const [usernameValue, setUsernameValue] = useState('');
  const [nickValue, setNickValue] = useState('');
  const [nickMode, setNickMode] = useState<'default' | 'ask'>('default');
  const [nameBusy, setNameBusy] = useState(false);
  const [nameError, setNameError] = useState('');
  const [nickBusy, setNickBusy] = useState(false);
  const [nickError, setNickError] = useState('');
  const [draftTheme, setDraftTheme] = useState<ThemeName>(theme);
  const [draftWallpaper, setDraftWallpaper] = useState<WallpaperId>(wallpaper);

  useEffect(() => {
    if (!open) return;
    setDraftTheme(theme);
    setDraftWallpaper(wallpaper);
  }, [open, theme, wallpaper]);

  // Leaving settings drops any theme preview that was not saved.
  useEffect(() => {
    if (!open) return;
    return () => onPreviewTheme(null);
  }, [open, onPreviewTheme]);

  const lookDirty = draftTheme !== theme || draftWallpaper !== wallpaper;

  function saveLook() {
    onTheme(draftTheme);
    onWallpaper(draftWallpaper);
    notify('Theme and background saved.');
  }

  useEffect(() => {
    if (!open || !user) return;
    setUsernameValue(user.username);
    setNickValue(user.nickname ?? '');
    setNickMode(user.nicknameMode === 'ask' ? 'ask' : 'default');
    setNameError('');
    setNickError('');
  }, [open, user]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    api
      .blocks()
      .then(({ blocked: list }) => setBlocked(list))
      .catch(() => undefined);
  }, [open]);

  async function copyMask() {
    if (!user) return;
    try {
      await navigator.clipboard.writeText(user.mask);
      notify('Mask copied.');
    } catch {
      notify('Could not copy. Select the mask by hand.');
    }
  }

  async function saveUsername(event: React.FormEvent) {
    event.preventDefault();
    if (!user) return;
    const clean = usernameValue.trim().toLowerCase();
    setNameError('');
    if (clean === user.username) {
      notify('That is already your username.');
      return;
    }
    if (clean.length < 3 || clean.length > 24) {
      setNameError('Use 3 to 24 characters.');
      return;
    }
    setNameBusy(true);
    try {
      const res = await api.saveStyle({ username: clean });
      updateUser(res.user);
      setUsernameValue(res.user.username);
      notify('Username saved.');
    } catch (caught) {
      setNameError(caught instanceof ApiError ? caught.message : 'That did not work.');
    } finally {
      setNameBusy(false);
    }
  }

  async function saveNickname(event: React.FormEvent) {
    event.preventDefault();
    if (!user) return;
    const clean = nickValue.trim();
    setNickError('');
    if (clean && (clean.length < 2 || clean.length > 24)) {
      setNickError('Use 2 to 24 characters, or leave it empty.');
      return;
    }
    setNickBusy(true);
    try {
      const res = await api.saveStyle({ nickname: clean, nicknameMode: nickMode });
      updateUser(res.user);
      setNickValue(res.user.nickname ?? '');
      setNickMode(res.user.nicknameMode === 'ask' ? 'ask' : 'default');
      notify('Nickname saved.');
    } catch (caught) {
      setNickError(caught instanceof ApiError ? caught.message : 'That did not work.');
    } finally {
      setNickBusy(false);
    }
  }

  async function changePassword(event: React.FormEvent) {
    event.preventDefault();
    setPwError('');
    if (next.length < 8) {
      setPwError('Use at least 8 characters.');
      return;
    }
    setPwBusy(true);
    try {
      const res = await api.changePassword({ current, next });
      localStorage.setItem('alibi-token', res.token);
      if (user && res.deviceToken) {
        localStorage.setItem(
          'hush-remember',
          JSON.stringify({ username: user.username, token: res.deviceToken }),
        );
      }
      setCurrent('');
      setNext('');
      setPasswordOpen(false);
      notify(
        user?.hasPassword === false
          ? 'Password saved. You can now sign in with your username and password.'
          : 'Password changed. Other devices are signed out.',
      );
    } catch (caught) {
      setPwError(caught instanceof ApiError ? caught.message : 'That did not work.');
    } finally {
      setPwBusy(false);
    }
  }

  async function wipe() {
    if (!user || wipeWord.trim().toLowerCase() !== user.username) return;
    setWipeBusy(true);
    try {
      await api.wipe();
      notify('Everything is gone. You are signed out.');
      onRoomsChanged?.();
      await forgetOneTap();
      signOut();
    } catch {
      notify('The wipe did not finish. Try again.');
    } finally {
      setWipeBusy(false);
    }
  }

  if (!open || !user) return null;

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-bg">
      <header className="flex shrink-0 items-center gap-2 border-b border-line bg-surface/90 px-3 py-2.5 backdrop-blur-sm sm:px-4">
        <IconButton label="Back to chat" onClick={onClose}>
          <ArrowLeft size={19} strokeWidth={1.9} />
        </IconButton>
        <div className="min-w-0 flex-1">
          <h2 className="display truncate text-xl font-semibold leading-tight">Settings</h2>
          <p className="truncate text-[13px] leading-tight text-muted">
            Names, look, media and privacy.
          </p>
        </div>
        <IconButton label="Close settings" onClick={onClose}>
          <X size={19} strokeWidth={1.9} />
        </IconButton>
      </header>

      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="settings-texture min-h-full px-3 py-4 sm:px-6 sm:py-6">
          <div className="mx-auto flex max-w-[680px] flex-col gap-4 pb-8">
            {/* ── Account and mask ─────────────────────────────────── */}
            <section className={card}>
              <div className="flex items-start gap-3">
                <Avatar mask={user.mask} color={user.color} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[16px] font-medium text-text">@{user.username}</p>
                  <p className="truncate text-[13px] text-muted">{user.email ?? user.phone}</p>
                </div>
                <button
                  type="button"
                  onClick={copyMask}
                  className="jelly flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-line px-2.5 text-[13px] text-muted hover:text-text"
                >
                  <Copy size={12} strokeWidth={2} aria-hidden />
                  Mask
                </button>
              </div>
              <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-2.5">
                <div className="min-w-0">
                  <p className="text-[13px] text-muted">Rooms see you as</p>
                  <p className="mt-0.5 truncate font-display text-[16px] font-semibold">{user.mask}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setPasswordOpen((v) => !v)}
                  aria-expanded={passwordOpen}
                  className="jelly flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-line px-2.5 text-[13px] text-muted hover:text-text"
                >
                  <KeyRound size={12} strokeWidth={2} aria-hidden />
                  Password
                  <ChevronDown
                    size={12}
                    strokeWidth={2}
                    className={cn('transition-transform duration-150', passwordOpen && 'rotate-180')}
                  />
                </button>
              </div>

              <AnimatePresence initial={false}>
                {passwordOpen ? (
                  <motion.form
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden"
                    onSubmit={changePassword}
                  >
                    <div className="mt-3 flex flex-col gap-2 border-t border-line pt-3">
                      {user.hasPassword === false ? (
                        <p className="text-[13px] leading-snug text-muted">
                          This account has no password yet. Type the one you want. After that you
                          can sign in with your username and password.
                        </p>
                      ) : (
                        <>
                          <label htmlFor="current-pass" className="text-[13px] text-muted">
                            Current password
                          </label>
                          <input
                            id="current-pass"
                            type="password"
                            value={current}
                            onChange={(event) => setCurrent(event.target.value)}
                            autoComplete="current-password"
                            className={field}
                            required
                          />
                        </>
                      )}
                      <label htmlFor="next-pass" className="text-[13px] text-muted">
                        New password
                      </label>
                      <input
                        id="next-pass"
                        type="password"
                        value={next}
                        onChange={(event) => setNext(event.target.value)}
                        autoComplete="new-password"
                        minLength={8}
                        className={field}
                        required
                      />
                      {pwError ? (
                        <p role="alert" className="text-[13px] text-alert">
                          {pwError}
                        </p>
                      ) : null}
                      <div className="flex justify-end">
                        <button
                          type="submit"
                          disabled={pwBusy}
                          className="jelly inline-flex h-8 items-center gap-1.5 rounded-full bg-accent px-3 text-[13px] font-semibold text-accent-ink disabled:opacity-50"
                        >
                          {pwBusy ? <Loader2 size={12} className="animate-spin" /> : null}
                          Save password
                        </button>
                      </div>
                    </div>
                  </motion.form>
                ) : null}
              </AnimatePresence>
            </section>

            {/* ── Username and nickname ───────────────────────────── */}
            <section className={card}>
              <div className="flex items-center gap-2">
                <span className="grid size-7 shrink-0 place-items-center rounded-full border border-line/70 bg-surface2/60 text-muted">
                  <UserRound size={14} strokeWidth={2} aria-hidden />
                </span>
                <h3 className="text-[14px] font-semibold text-text">Your names</h3>
              </div>

              <form className="mt-3" onSubmit={saveUsername}>
                <label htmlFor="settings-username" className="text-[13px] text-muted">
                  Username
                </label>
                <div className="mt-1 flex gap-2">
                  <input
                    id="settings-username"
                    value={usernameValue}
                    onChange={(event) => setUsernameValue(event.target.value)}
                    autoComplete="username"
                    maxLength={24}
                    spellCheck={false}
                    className={field}
                  />
                  <button
                    type="submit"
                    disabled={nameBusy}
                    className="jelly inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-accent px-4 text-[14px] font-semibold text-accent-ink disabled:opacity-50"
                  >
                    {nameBusy ? <Loader2 size={13} className="animate-spin" /> : null}
                    Save
                  </button>
                </div>
                <p className="mt-1 text-[13px] text-muted">
                  You sign in with this name. Other people never see it.
                </p>
                {nameError ? (
                  <p role="alert" className="mt-1 text-[13px] text-alert">
                    {nameError}
                  </p>
                ) : null}
              </form>

              <form className="mt-4 border-t border-line pt-3" onSubmit={saveNickname}>
                <label htmlFor="settings-nickname" className="text-[13px] text-muted">
                  Default nickname
                </label>
                <div className="mt-1 flex gap-2">
                  <input
                    id="settings-nickname"
                    value={nickValue}
                    onChange={(event) => setNickValue(event.target.value)}
                    placeholder={user.username}
                    autoComplete="nickname"
                    maxLength={24}
                    className={field}
                  />
                  <button
                    type="submit"
                    disabled={nickBusy}
                    className="jelly inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-accent px-4 text-[14px] font-semibold text-accent-ink disabled:opacity-50"
                  >
                    {nickBusy ? <Loader2 size={13} className="animate-spin" /> : null}
                    Save
                  </button>
                </div>
                <p className="mt-1 text-[13px] text-muted">
                  People in a room see this name. Leave it empty to use your username.
                </p>

                <div className="mt-3">
                  <p className="text-[13px] text-muted">When I enter a room</p>
                  <div
                    className="mt-1.5 grid grid-cols-2 gap-1 rounded-sm bg-surface2 p-1"
                    role="radiogroup"
                    aria-label="Nickname behavior"
                  >
                    {(
                      [
                        ['default', 'Use by default'],
                        ['ask', 'Ask every time'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        role="radio"
                        aria-checked={nickMode === id}
                        onClick={() => setNickMode(id)}
                        className={cn(
                          'jelly h-8 rounded-xs px-2 text-[13px] font-medium',
                          nickMode === id
                            ? 'bg-accent text-accent-ink'
                            : 'text-muted hover:text-text',
                        )}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <p className="mt-1 text-[13px] text-muted">
                    {nickMode === 'ask'
                      ? 'A small window asks for your name each time you enter a room.'
                      : 'Your default nickname is used without a question.'}
                  </p>
                </div>
                {nickError ? (
                  <p role="alert" className="mt-1 text-[13px] text-alert">
                    {nickError}
                  </p>
                ) : null}
              </form>
            </section>

            {/* ── Theme ───────────────────────────────────────────── */}
            <section className={card}>
              <div className="flex items-center gap-2">
                <span className="grid size-7 shrink-0 place-items-center rounded-full border border-line/70 bg-surface2/60 text-muted">
                  <Palette size={14} strokeWidth={2} aria-hidden />
                </span>
                <h3 className="text-[14px] font-semibold text-text">Theme</h3>
                {draftTheme !== theme ? (
                  <span className="ml-auto rounded-full bg-accent/15 px-2.5 py-0.5 text-[12px] font-medium text-accent">
                    Preview
                  </span>
                ) : null}
              </div>
              <p className="mt-0.5 text-[13px] text-muted">
                Tap a theme to preview it. Tap Save below the background to keep it.
              </p>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {THEMES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={draftTheme === item.id}
                    onClick={() => {
                      setDraftTheme(item.id);
                      onPreviewTheme(item.id);
                    }}
                    className={cn(
                      'jelly rounded-[18px] p-0.5',
                      draftTheme === item.id
                        ? 'ring-2 ring-accent'
                        : 'ring-1 ring-line hover:ring-muted/60',
                    )}
                  >
                    <span className="flex h-9 overflow-hidden rounded-[14px]" aria-hidden>
                      {item.swatch.map((color) => (
                        <span key={color} className="flex-1" style={{ backgroundColor: color }} />
                      ))}
                    </span>
                    <span className="mt-1 block truncate px-0.5 text-left text-[13px] text-muted">
                      {item.label}
                    </span>
                  </button>
                ))}
              </div>
            </section>

            {/* ── Chat background with textures ───────────────────── */}
            <section className={card}>
              <h3 className="text-[14px] font-semibold text-text">Chat background</h3>
              <p className="mt-0.5 text-[13px] text-muted">
                Shown behind messages in every room. Open the list and pick a plain colour, gradient,
                pattern or texture. Tap Save below to keep it.
              </p>
              <BackgroundDropdown
                value={draftWallpaper}
                onChange={setDraftWallpaper}
                theme={draftTheme}
              />
            </section>

            {/* ── Save theme and background ───────────────────────── */}
            <section className={card}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-[14px] font-semibold text-text">Save theme and background</h3>
                  <p className="mt-0.5 text-[13px] text-muted">
                    {lookDirty
                      ? 'Preview only. Tap Save to keep this theme and background.'
                      : 'Your theme and background are saved.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={saveLook}
                  disabled={!lookDirty}
                  className="jelly inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-accent px-5 text-[14px] font-semibold text-accent-ink disabled:opacity-50"
                >
                  <Check size={15} strokeWidth={2.8} />
                  Save
                </button>
              </div>
            </section>

            {/* ── Device preferences ──────────────────────────────── */}
            <section className={card}>
              <h3 className="text-[14px] font-semibold text-text">Chats and media</h3>
              <p className="mt-0.5 text-[13px] text-muted">These settings apply on this device.</p>
              <div className="mt-2 divide-y divide-line/70">
                <Toggle
                  label="Auto-download media"
                  hint="Show pictures in chat as soon as they appear. Turn off to load them with a tap and save data."
                  checked={prefs.autoMedia}
                  onChange={(next) => setPrefs({ autoMedia: next })}
                />
                <Toggle
                  label="Notification sounds"
                  hint="Play a soft tone when a new message arrives in the open room."
                  checked={prefs.sounds}
                  onChange={(next) => setPrefs({ sounds: next })}
                />
                <Toggle
                  label="Message previews"
                  hint="Show the last message line on each chat in the list."
                  checked={prefs.previews}
                  onChange={(next) => setPrefs({ previews: next })}
                />
              </div>
            </section>

            {/* ── Blocked masks ───────────────────────────────────── */}
            <section className={card}>
              <h3 className="text-[14px] font-semibold text-text">Blocked masks</h3>
              <p className="mt-0.5 text-[13px] text-muted">
                Their messages stay out of your view until you unblock them.
              </p>
              <div className="mt-2 divide-y divide-line/70">
                {blocked.length === 0 ? (
                  <p className="py-3 text-[13px] text-muted">
                    Nobody is blocked. Use the message menu to block a mask.
                  </p>
                ) : (
                  blocked.map((person) => (
                    <div key={person.id} className="flex items-center gap-2.5 py-2.5">
                      <Avatar mask={person.mask} color={person.color} size={26} />
                      <span className="min-w-0 flex-1 truncate text-[14px] text-text">
                        {person.mask}
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          await api.unblock(person.id).catch(() => undefined);
                          setBlocked((current) => current.filter((item) => item.id !== person.id));
                          notify('Unblocked.');
                        }}
                        className="jelly flex h-7 items-center gap-1 rounded-full border border-line px-2.5 text-[13px] text-muted hover:text-text"
                      >
                        <Ban size={11} strokeWidth={2} aria-hidden />
                        Unblock
                      </button>
                    </div>
                  ))
                )}
              </div>
            </section>

            <section className={card}>
              <h3 className="text-[14px] font-semibold text-text">What we keep</h3>
              <p className="mt-1 text-[13px] leading-relaxed text-muted">
                Your username, email and a password hash. Your mask, your messages, and which rooms
                you joined. Messages stay for 30 days. A screenshot is always possible, so share
                only what you are happy to lose.
              </p>
            </section>

            <section className={card}>
              <h3 className="text-[14px] font-semibold text-text">Leaving</h3>
              <div className="mt-2 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={signOut}
                  className="jelly flex w-full items-center gap-3 rounded-full border border-line px-4 py-2.5 text-left text-[16px] text-text hover:border-accent/40 hover:bg-surface2"
                >
                  <LogOut size={15} strokeWidth={2} className="text-muted" aria-hidden />
                  Sign out on this device
                </button>

                {wipeOpen ? (
                  <div className="rounded-[20px] border border-alert/40 p-3.5">
                    <p className="text-[13px] leading-relaxed text-text">
                      This deletes your account, your messages and your memberships. It cannot be
                      undone. Type <span className="font-mono">{user.username}</span> to confirm.
                    </p>
                    <div className="mt-2 flex gap-2">
                      <input
                        value={wipeWord}
                        onChange={(event) => setWipeWord(event.target.value)}
                        aria-label="Type your username to confirm"
                        className={field}
                      />
                      <button
                        type="button"
                        disabled={wipeBusy || wipeWord.trim().toLowerCase() !== user.username}
                        onClick={() => void wipe()}
                        className="jelly inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-alert px-4 text-[14px] font-semibold text-[#0e1113] disabled:opacity-40"
                      >
                        {wipeBusy ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : (
                          <Trash2 size={13} strokeWidth={2.2} />
                        )}
                        Wipe
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setWipeOpen(true)}
                    className="jelly flex w-full items-center gap-3 rounded-full border border-line px-4 py-2.5 text-left text-[16px] text-alert hover:border-alert/40 hover:bg-surface2"
                  >
                    <ShieldOff size={15} strokeWidth={2} aria-hidden />
                    Wipe me and leave everything
                  </button>
                )}
              </div>
            </section>

            <p className="text-center text-[13px] text-muted">hush 1.1</p>
          </div>
        </div>
      </div>
    </div>
  );
}
