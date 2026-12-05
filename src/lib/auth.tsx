// ============================================================================
// ASK JUNO — authentication context
// ============================================================================
// Provides the logged-in user + auth actions across the app. Persists the JWT
// in localStorage (the database remains the source of truth for student
// data; the token only carries the session identity).
// ============================================================================
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { api, ApiError, setToken, getTokenValue, type AuthUser } from './api';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  authError: string;
  login: (email: string, password: string) => Promise<void>;
  register: (fullName: string, email: string, password: string) => Promise<AuthUser>;
  logout: () => void;
  refresh: () => Promise<void>;
  setUser: (u: AuthUser | null) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');

  const refresh = useCallback(async () => {
    if (!getTokenValue()) {
      setUser(null);
      setAuthError('');
      setLoading(false);
      return;
    }
    try {
      const res = await api.auth.me();
      if (res.success && res.user) {
        setUser(res.user);
        setAuthError('');
      } else {
        setUser(null);
        setToken(null);
        setAuthError('');
      }
    } catch (error) {
      setUser(null);
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
        setToken(null);
        setAuthError('');
      } else {
        setAuthError('Could not verify your saved session. Check your connection and retry.');
      }
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await api.auth.login({ email, password });
    if (!res.success || !res.token) throw new Error(res.error || 'Login failed.');
    setToken(res.token);
    if (res.user) setUser(res.user);
    setAuthError('');
  }, []);

  const register = useCallback(async (fullName: string, email: string, password: string) => {
    const res = await api.auth.register({ fullName, email, password });
    if (!res.success || !res.token) throw new Error(res.error || 'Registration failed.');
    setToken(res.token);
    if (res.user) setUser(res.user);
    setAuthError('');
    return res.user as AuthUser;
  }, []);

  const logout = useCallback(() => {
    api.auth.logout().catch(() => {});
    setToken(null);
    setUser(null);
    setAuthError('');
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, authError, login, register, logout, refresh, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
