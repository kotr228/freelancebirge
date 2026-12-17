import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { api, setUnauthorizedHandler, TOKEN_KEY } from './api';
import { tokenStorage } from './storage';
import type { UserMe } from './types';

interface AuthState {
  user: UserMe | null;
  /** true, поки перевіряємо збережений токен при старті */
  loading: boolean;
  signIn: (username: string, password: string) => Promise<void>;
  signUp: (username: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  setUser: (user: UserMe) => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserMe | null>(null);
  const [loading, setLoading] = useState(true);

  const signOut = useCallback(async () => {
    await tokenStorage.remove(TOKEN_KEY);
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => void signOut());
    (async () => {
      try {
        if (await tokenStorage.get(TOKEN_KEY)) setUser(await api.me());
      } catch {
        await tokenStorage.remove(TOKEN_KEY);
      } finally {
        setLoading(false);
      }
    })();
    return () => setUnauthorizedHandler(null);
  }, [signOut]);

  const signIn = useCallback(async (username: string, password: string) => {
    const token = await api.login({ username, password });
    await tokenStorage.set(TOKEN_KEY, token);
    setUser(await api.me());
  }, []);

  const signUp = useCallback(
    async (username: string, email: string, password: string) => {
      await api.register({ username, email, password });
      await signIn(username, password);
    },
    [signIn],
  );

  const value = useMemo(
    () => ({ user, loading, signIn, signUp, signOut, setUser }),
    [user, loading, signIn, signUp, signOut],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth має викликатися всередині AuthProvider');
  return ctx;
}
