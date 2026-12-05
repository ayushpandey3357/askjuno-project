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
import { setToken, type AuthUser } from './api';
import { data } from './store';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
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

  const refresh = useCallback(async () => {
    const res = await data.auth.me();
    if (res.success && res.user) {
      setUser(res.user);
    } else {
      setUser(null);
      setToken(null);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await data.auth.login({ email, password });
    if (!res.success || !res.token) throw new Error(res.error || 'Login failed.');
    setToken(res.token);
    if (res.user) setUser(res.user);
  }, []);

  const register = useCallback(async (fullName: string, email: string, password: string) => {
    const res = await data.auth.register({ fullName, email, password });
    if (!res.success || !res.token) throw new Error(res.error || 'Registration failed.');
    setToken(res.token);
    if (res.user) setUser(res.user);
    return res.user as AuthUser;
  }, []);

  const logout = useCallback(() => {
    data.auth.logout().catch(() => {});
    setToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refresh, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
