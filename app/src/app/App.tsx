import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChatScreen } from './ChatScreen';
import { AuthScreen } from '../features/auth/AuthScreen';
import { Toast, type ToastData } from '../components/ui/Toast';
import { SessionProvider, useSession } from '../lib/session';
import { api } from '../lib/api';
import type { ThemeName } from '../lib/types';
import type { WallpaperId } from '../lib/wallpaper';

const THEME_KEY = 'alibi-theme';
const WALL_KEY = 'alibi-wallpaper';

function Splash() {
  return (
    <div className="grid min-h-dvh place-items-center bg-bg text-text">
      <div className="flex items-center gap-2.5">
        <span
          aria-hidden
          className="grid size-9 animate-pulse place-items-center rounded-sm bg-accent font-display text-lg font-extrabold lowercase text-accent-ink"
        >
          h
        </span>
        <span className="display text-lg font-semibold tracking-tight">hush</span>
      </div>
    </div>
  );
}

function Root() {
  const { user, ready, updateUser } = useSession();
  const [theme, setTheme] = useState<ThemeName>(
    () => (localStorage.getItem(THEME_KEY) as ThemeName) || 'midnight',
  );
  const [wallpaper, setWallpaper] = useState<WallpaperId>(
    () => (localStorage.getItem(WALL_KEY) as WallpaperId) || 'plain',
  );
  const [toast, setToast] = useState<ToastData | null>(null);
  const resetToken = new URLSearchParams(location.search).get('reset') ?? undefined;

  useEffect(() => {
    if (!user) return;
    setTheme(user.theme);
    setWallpaper(user.wallpaper as WallpaperId);
  }, [user?.id]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem(THEME_KEY, theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
    if (meta && bg) meta.setAttribute('content', bg);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem(WALL_KEY, wallpaper);
  }, [wallpaper]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const notify = useCallback((text: string) => setToast({ id: Date.now(), text }), []);

  const pickTheme = useCallback(
    (next: ThemeName) => {
      const root = document.documentElement;
      root.classList.add('theme-fade');
      window.setTimeout(() => root.classList.remove('theme-fade'), 420);
      setTheme(next);
      updateUser({ theme: next });
      api.saveStyle({ theme: next }).catch(() => undefined);
    },
    [updateUser],
  );

  const pickWallpaper = useCallback(
    (next: WallpaperId) => {
      setWallpaper(next);
      updateUser({ wallpaper: next });
      api.saveStyle({ wallpaper: next }).catch(() => undefined);
    },
    [updateUser],
  );

  if (!ready) return <Splash />;

  return (
    <>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={user ? 'chat' : 'auth'}
          initial={{ opacity: 0, scale: 0.995 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.995 }}
          transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        >
          {user ? (
            <ChatScreen
              theme={theme}
              onTheme={pickTheme}
              wallpaper={wallpaper}
              onWallpaper={pickWallpaper}
              notify={notify}
            />
          ) : (
            <AuthScreen resetToken={resetToken} />
          )}
        </motion.div>
      </AnimatePresence>
      <Toast toast={toast} />
    </>
  );
}

export function App() {
  return (
    <SessionProvider>
      <Root />
    </SessionProvider>
  );
}
