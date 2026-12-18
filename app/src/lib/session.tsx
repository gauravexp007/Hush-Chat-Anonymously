import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { api, getToken, setToken } from './api'
import { clearRemembered, getRemembered, rememberAccount } from './remember';
import { socket } from './realtime';
import type { SessionUser } from './types';

interface SessionValue {
  user: SessionUser | null;
  ready: boolean;
  signIn: (username: string, password: string, remember?: boolean) => Promise<void>;
  signInOneTap: () => Promise<void>;
  forgetOneTap: () => Promise<void>;
  signUpStart: (input: {
    contact: string;
    username: string;
    password: string;
  }) => Promise<{ contact: string; kind: 'email' | 'phone'; sent: boolean; devCode?: string | null }>;
  signUpVerify: (contact: string, code: string) => Promise<void>;
  signInGoogle: (
    idToken: string,
    username?: string,
    password?: string,
  ) => Promise<{ needsUsername: true; email: string } | null>;
  adopt: (token: string, user: SessionUser, deviceToken?: string) => void;
  signOut: () => void;
  updateUser: (patch: Partial<SessionUser>) => void;
  accessToken: string;
}

const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    if (!getToken()) {
      setReady(true);
      return;
    }
    api
      .me()
      .then(({ user: found }) => {
        if (!alive) return;
        setUser(found);
      })
      .catch(() => {
        setToken(null);
      })
      .finally(() => {
        if (alive) setReady(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const token = getToken();
    if (user && token) socket.connect(token);
    return () => socket.disconnect();
  }, [user]);

  const signIn = useCallback(async (username: string, password: string, remember = true) => {
    const res = await api.login({ username, password });
    if (remember) rememberAccount(res.user.username, res.deviceToken);
    setToken(res.token);
    setUser(res.user);
  }, []);

  const signUpStart = useCallback(
    async (input: { contact: string; username: string; password: string }) =>
      api.signupStart(input),
    [],
  );

  const signUpVerify = useCallback(async (contact: string, code: string) => {
    const res = await api.signupVerify({ contact, code });
    rememberAccount(res.user.username, res.deviceToken);
    setToken(res.token);
    setUser(res.user);
  }, []);

  const signInGoogle = useCallback(async (idToken: string, username?: string, password?: string) => {
    const res = await api.google({ idToken, username, password });
    if ('needsUsername' in res) return res;
    rememberAccount(res.user.username, res.deviceToken);
    setToken(res.token);
    setUser(res.user);
    return null;
  }, []);

  const signInOneTap = useCallback(async () => {
    const saved = getRemembered();
    if (!saved) throw new Error('No saved account');
    const res = await api.oneTap(saved.token);
    rememberAccount(res.user.username, res.deviceToken);
    setToken(res.token);
    setUser(res.user);
  }, []);

  const forgetOneTap = useCallback(async () => {
    const saved = getRemembered();
    clearRemembered();
    if (saved) {
      await api.forgetOneTap(saved.token).catch(() => undefined);
    }
  }, []);

  const adopt = useCallback((token: string, next: SessionUser, deviceToken?: string) => {
    rememberAccount(next.username, deviceToken);
    setToken(token);
    setUser(next);
  }, []);

  const signOut = useCallback(() => {
    socket.disconnect();
    setToken(null);
    setUser(null);
  }, []);

  const updateUser = useCallback((patch: Partial<SessionUser>) => {
    setUser((current) => (current ? { ...current, ...patch } : current));
  }, []);

  const value = useMemo(
    () => ({
      user,
      ready,
      signIn,
      signUpStart,
      signUpVerify,
            signInOneTap, forgetOneTap, signInGoogle, adopt, signOut, updateUser, accessToken: getToken(),
    }),
    [user, ready, signIn, signUpStart, signUpVerify, signInGoogle, signInOneTap, forgetOneTap, adopt, signOut, updateUser],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const value = useContext(SessionContext);
  if (!value) throw new Error('SessionProvider is missing');
  return value;
}
