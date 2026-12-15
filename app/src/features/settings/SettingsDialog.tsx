import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Ban,
  Check,
  ChevronDown,
  Copy,
  KeyRound,
  Loader2,
  LogOut,
  ShieldOff,
  Trash2,
  X,
} from 'lucide-react';
import { IconButton } from '../../components/ui/IconButton';
import { Avatar } from '../../components/ui/Avatar';
import { api, ApiError } from '../../lib/api';
import { useSession } from '../../lib/session';
import { THEMES } from '../../lib/themes';
import { WALLPAPERS, type Wallpaper, type WallpaperId } from '../../lib/wallpaper';
import { cn } from '../../lib/cn';
import type { ThemeName } from '../../lib/types';

const GROUPS: Array<Wallpaper['group']> = ['Plain', 'Gradients', 'Patterns'];

const field =
  'h-10 w-full rounded-sm border border-line bg-bg/40 px-3 text-sm text-text placeholder:text-muted transition-colors duration-150 focus:border-accent/70 focus:outline-none focus-visible:outline-none';

interface Props {
  open: boolean;
  onClose: () => void;
  theme: ThemeName;
  onTheme: (theme: ThemeName) => void;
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

function WallpaperTile({
  item,
  active,
  onPick,
}: {
  item: Wallpaper;
  active: boolean;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onPick}
      className={cn(
        'group/tile rounded-sm p-0.5 text-left transition-[transform,box-shadow] duration-200 ease-[cubic-bezier(.16,1,.3,1)] hover:-translate-y-0.5 active:scale-[0.97]',
        item.group === 'Plain' ? 'col-span-3' : '',
        active ? 'ring-2 ring-accent' : 'ring-1 ring-line hover:ring-muted/60',
      )}
    >
      <span className="relative block h-[54px] overflow-hidden rounded-xs">
        <WallpaperSwatch item={item} />
        {item.group === 'Plain' ? (
          <span className="absolute inset-0 flex items-center justify-center text-[11px] text-muted">
            No background
          </span>
        ) : (
          <span className="absolute inset-x-2 top-2.5 flex flex-col gap-1" aria-hidden>
            <span className="h-2 w-9 rounded-full bg-surface2" />
            <span className="ml-auto h-2 w-11 rounded-full bg-accent/80" />
            <span className="h-2 w-8 rounded-full bg-surface2" />
          </span>
        )}
        {active ? (
          <span className="absolute bottom-1 right-1 grid size-4 place-items-center rounded-full bg-accent text-accent-ink">
            <Check size={10} strokeWidth={3.4} />
          </span>
        ) : null}
      </span>
      <span className="mt-1 block truncate px-0.5 text-[11px] text-muted">{item.label}</span>
    </button>
  );
}

export function SettingsDialog({
  open,
  onClose,
  theme,
  onTheme,
  wallpaper,
  onWallpaper,
  notify,
  onRoomsChanged,
}: Props) {
  const reduced = useReducedMotion();
  const { user, signOut, updateUser } = useSession();
  const [blocked, setBlocked] = useState<Array<{ id: string; mask: string; color: string }>>([]);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [pwError, setPwError] = useState('');
  const [wipeOpen, setWipeOpen] = useState(false);
  const [wipeWord, setWipeWord] = useState('');
  const [wipeBusy, setWipeBusy] = useState(false);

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
      signOut();
    } catch {
      notify('The wipe did not finish. Try again.');
    } finally {
      setWipeBusy(false);
    }
  }

  return (
    <AnimatePresence>
      {open && user ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
          <motion.div
            className="absolute inset-0 bg-[#0e1113]/70"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Settings"
            className="elev-3 relative flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-xl border border-line bg-surface sm:max-w-[440px] sm:rounded-lg"
            initial={reduced ? { opacity: 0 } : { y: 48, opacity: 0 }}
            animate={reduced ? { opacity: 1 } : { y: 0, opacity: 1 }}
            exit={reduced ? { opacity: 0 } : { y: 32, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 340, damping: 34 }}
          >
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-line px-4 py-3">
              <h2 className="display text-lg font-semibold">Settings</h2>
              <IconButton label="Close settings" onClick={onClose}>
                <X size={19} strokeWidth={1.9} />
              </IconButton>
            </div>

            <div className="scroll-thin min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-3">
              <div className="rounded-md border border-line bg-bg/50 p-3">
                <div className="flex items-start gap-3">
                  <Avatar mask={user.mask} color={user.color} size={38} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-text">@{user.username}</p>
                    <p className="truncate text-[11px] text-muted">{user.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={copyMask}
                    className="flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-line px-2.5 text-[11px] text-muted transition-colors duration-150 hover:text-text"
                  >
                    <Copy size={12} strokeWidth={2} aria-hidden />
                    Mask
                  </button>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-2.5">
                  <div className="min-w-0">
                    <p className="text-[11px] text-muted">Rooms see you as</p>
                    <p className="mt-0.5 truncate font-display text-sm font-semibold">{user.mask}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      updateUser({ mask: user.mask });
                      setPasswordOpen((v) => !v);
                    }}
                    aria-expanded={passwordOpen}
                    className="flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-line px-2.5 text-[11px] text-muted transition-colors duration-150 hover:text-text"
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
                          <p className="text-[11px] leading-snug text-muted">
                            This account has no password yet. Type the one you want. After that you
                            can sign in with your username and password.
                          </p>
                        ) : (
                          <>
                            <label htmlFor="current-pass" className="text-[11px] text-muted">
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
                        <label htmlFor="next-pass" className="text-[11px] text-muted">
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
                          <p role="alert" className="text-[11px] text-alert">
                            {pwError}
                          </p>
                        ) : null}
                        <div className="flex justify-end">
                          <button
                            type="submit"
                            disabled={pwBusy}
                            className="inline-flex h-8 items-center gap-1.5 rounded-full bg-accent px-3 text-[11px] font-semibold text-accent-ink disabled:opacity-50"
                          >
                            {pwBusy ? <Loader2 size={12} className="animate-spin" /> : null}
                            Save password
                          </button>
                        </div>
                      </div>
                    </motion.form>
                  ) : null}
                </AnimatePresence>
              </div>

              <section className="mt-5">
                <h3 className="text-xs font-semibold text-text">Theme</h3>
                <p className="mt-0.5 text-[11px] text-muted">
                  Colours for every screen. Saved to your account.
                </p>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {THEMES.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={theme === item.id}
                      onClick={() => onTheme(item.id)}
                      className={cn(
                        'rounded-sm p-0.5 transition-[transform,box-shadow] duration-200 ease-[cubic-bezier(.16,1,.3,1)] hover:-translate-y-0.5 active:scale-[0.97]',
                        theme === item.id
                          ? 'ring-2 ring-accent'
                          : 'ring-1 ring-line hover:ring-muted/60',
                      )}
                    >
                      <span className="flex h-9 overflow-hidden rounded-xs" aria-hidden>
                        {item.swatch.map((color) => (
                          <span key={color} className="flex-1" style={{ backgroundColor: color }} />
                        ))}
                      </span>
                      <span className="mt-1 block truncate px-0.5 text-left text-[11px] text-muted">
                        {item.label}
                      </span>
                    </button>
                  ))}
                </div>
              </section>

              <section className="mt-5">
                <h3 className="text-xs font-semibold text-text">Chat background</h3>
                <p className="mt-0.5 text-[11px] text-muted">Shown behind messages in every room.</p>
                {GROUPS.map((group) => (
                  <div key={group} className="mt-3">
                    <h4 className="text-[11px] text-muted">{group}</h4>
                    <div className="mt-1.5 grid grid-cols-3 gap-2">
                      {WALLPAPERS.filter((item) => item.group === group).map((item) => (
                        <WallpaperTile
                          key={item.id}
                          item={item}
                          active={wallpaper === item.id}
                          onPick={() => onWallpaper(item.id)}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </section>

              <section className="mt-5">
                <h3 className="text-xs font-semibold text-text">Blocked masks</h3>
                <p className="mt-0.5 text-[11px] text-muted">
                  Their messages stay out of your view until you unblock them.
                </p>
                <div className="mt-2 divide-y divide-line/70">
                  {blocked.length === 0 ? (
                    <p className="py-3 text-[11px] text-muted">
                      Nobody is blocked. Use the message menu to block a mask.
                    </p>
                  ) : (
                    blocked.map((person) => (
                      <div key={person.id} className="flex items-center gap-2.5 py-2.5">
                        <Avatar mask={person.mask} color={person.color} size={26} />
                        <span className="min-w-0 flex-1 truncate text-xs text-text">
                          {person.mask}
                        </span>
                        <button
                          type="button"
                          onClick={async () => {
                            await api.unblock(person.id).catch(() => undefined);
                            setBlocked((current) => current.filter((item) => item.id !== person.id));
                            notify('Unblocked.');
                          }}
                          className="flex h-7 items-center gap-1 rounded-full border border-line px-2.5 text-[11px] text-muted transition-colors duration-150 hover:text-text"
                        >
                          <Ban size={11} strokeWidth={2} aria-hidden />
                          Unblock
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </section>

              <section className="mt-5 rounded-md border border-line p-3">
                <h3 className="text-xs font-semibold text-text">What we keep</h3>
                <p className="mt-1 text-[11px] leading-relaxed text-muted">
                  Your username, email and a password hash. Your mask, your messages, and which rooms
                  you joined. Messages stay for 30 days. A screenshot is always possible, so share
                  only what you are happy to lose.
                </p>
              </section>

              <section className="mt-5">
                <h3 className="text-xs font-semibold text-text">Leaving</h3>
                <div className="mt-2 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={signOut}
                    className="flex w-full items-center gap-3 rounded-sm border border-line px-3 py-2.5 text-left text-sm text-text transition-colors duration-150 hover:bg-surface2"
                  >
                    <LogOut size={15} strokeWidth={2} className="text-muted" aria-hidden />
                    Sign out on this device
                  </button>

                  {wipeOpen ? (
                    <div className="rounded-sm border border-alert/40 p-3">
                      <p className="text-[11px] leading-relaxed text-text">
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
                          className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-sm bg-alert px-3 text-xs font-semibold text-[#0e1113] disabled:opacity-40"
                        >
                          {wipeBusy ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} strokeWidth={2.2} />}
                          Wipe
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setWipeOpen(true)}
                      className="flex w-full items-center gap-3 rounded-sm border border-line px-3 py-2.5 text-left text-sm text-alert transition-colors duration-150 hover:bg-surface2"
                    >
                      <ShieldOff size={15} strokeWidth={2} aria-hidden />
                      Wipe me and leave everything
                    </button>
                  )}
                </div>
              </section>

              <p className="mt-4 text-center text-[11px] text-muted">hush 1.0</p>
            </div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}
