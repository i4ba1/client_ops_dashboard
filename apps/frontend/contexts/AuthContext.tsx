'use client';

import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from 'react';
import { api, ApiError } from '../lib/api-client';
import { setAccessToken, clearAccessToken, onAccessTokenChange } from '../lib/access-token-store';
import type { CurrentUser, LoginResponse, RefreshResponse } from '../lib/types';

interface AuthContextValue {
  user: CurrentUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  hasToken: boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [hasToken, setHasToken] = useState(false);

  useEffect(() => {
    // Silent refresh on mount so a page reload doesn't force a re-login.
    (async () => {
      try {
        const res = await api.post<RefreshResponse>('/auth/refresh');
        setAccessToken(res.data.accessToken);
      } catch {
        /* not logged in — fine */
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => onAccessTokenChange((t) => setHasToken(t !== null)), []);

  const login = useCallback(async (email: string, password: string): Promise<void> => {
    const res = await api.post<LoginResponse>('/auth/login', {
      email,
      password,
      deviceLabel: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown',
    });
    setAccessToken(res.data.accessToken);
    setUser(res.data.user);
  }, []);

  const logout = useCallback(async (): Promise<void> => {
    try {
      await api.post('/auth/logout');
    } catch (e) {
      if (!(e instanceof ApiError) || e.status !== 401) {
        // 401 here just means the token was already invalid; ignore it.
        // Any other error is unexpected; let it bubble.
        throw e;
      }
    }
    clearAccessToken();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, hasToken }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
