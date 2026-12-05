// ============================================================================
// ASK JUNO — Signup Screen (after recommendations, guest-first flow)
// ============================================================================
// Shown once a guest has completed their assessment and seen recommendations.
// Collects account credentials (prefilled from guest details) and migrates the
// guest session into the new account. Also supports existing-user login with a
// guest-data merge prompt.
// ============================================================================
import { useState } from 'react';
import { Mail, Lock, User, Phone, ShieldCheck, Sparkles, AlertTriangle } from 'lucide-react';
import { data } from '../lib/store';
import { setToken } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Button } from './ui';
import type { StudentProfile } from '../types';

type Mode = 'signup' | 'login';

export function SignupScreen({
  profile,
  sessionId,
  onLoggedIn,
}: {
  profile: StudentProfile;
  sessionId: string;
  onLoggedIn: () => void;
}) {
  const { setUser, login } = useAuth();
  const [mode, setMode] = useState<Mode>('signup');

  // Signup fields (prefilled from guest details).
  const [fullName, setFullName] = useState(profile.studentName || '');
  const [email, setEmail] = useState(profile.studentEmail || '');
  const [phone, setPhone] = useState(profile.phone || '');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Login fields.
  const [loginEmail, setLoginEmail] = useState(profile.studentEmail || '');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  // Merge state after login.
  const [showMerge, setShowMerge] = useState(false);
  const [merging, setMerging] = useState(false);
  // Guest migration dialog on signup.
  const [showMigration, setShowMigration] = useState(true);
  const [importing, setImporting] = useState(false);

  const submitSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!fullName.trim()) return setError('Please enter your full name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setError('Please enter a valid email address.');
    if (password.length < 6) return setError('Password must be at least 6 characters.');
    if (password !== confirm) return setError('Passwords do not match.');
    if (!agreed) return setError('Please accept the Terms and Privacy Policy.');

    setLoading(true);
    try {
      const res = await data.guest.signup({ sessionId, fullName: fullName.trim(), email: email.trim(), password });
      if (res.success && res.token && res.user) {
        setToken(res.token);
        setUser(res.user);
        localStorage.removeItem('askjuno_guest_session');
        onLoggedIn();
      } else {
        setError(res.error || 'Signup failed. Your guest data is preserved — please try again.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Signup failed. Your guest data is preserved.');
    } finally {
      setLoading(false);
    }
  };

  const submitLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoginLoading(true);
    try {
      await login(loginEmail, loginPassword);
      // After login, check whether a guest session has data to merge.
      setLoginLoading(false);
      setShowMerge(true);
    } catch (err) {
      setLoginLoading(false);
      setLoginError(err instanceof Error ? err.message : 'Login failed.');
    }
  };

  const doMerge = async () => {
    setMerging(true);
    try {
      await data.guest.merge(sessionId);
      localStorage.removeItem('askjuno_guest_session');
      setShowMerge(false);
      onLoggedIn();
    } catch (err) {
      setMerging(false);
      setLoginError(err instanceof Error ? err.message : 'Merge failed.');
    }
  };

  const discardGuest = () => {
    data.guest.deleteSession(sessionId).catch(() => {});
    localStorage.removeItem('askjuno_guest_session');
    setShowMerge(false);
    onLoggedIn();
  };

  return (
    <div className="mx-auto max-w-lg">
      {/* Header */}
      <div className="mb-6 text-center">
        <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-full bg-indigo-50 text-indigo-600">
          <Sparkles className="size-6" />
        </div>
        <h1 className="text-xl font-semibold text-neutral-800">Your personalised college recommendations are ready!</h1>
        <p className="mt-2 text-sm leading-relaxed text-neutral-500">
          Create your free ASK JUNO account to save your admission profile, track your shortlisted colleges and access your personalised student dashboard anytime.
        </p>
      </div>

      {/* Guest migration dialog */}
      {showMigration && (
        <div className="mb-5 rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50 to-violet-50 p-5">
          <div className="flex items-start gap-3">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-indigo-600 text-white">
              <Sparkles className="size-5" />
            </div>
            <div className="flex-1">
              <h3 className="font-semibold text-neutral-800">Save your admission journey</h3>
              <p className="mt-1 text-sm leading-relaxed text-neutral-600">
                Would you like to save your previous admission journey to your account? This imports your preferences, recommendations and saved colleges so they're available after signup.
              </p>
              <div className="mt-4 flex gap-2">
                <button
                  onClick={async () => {
                    setImporting(true);
                    try {
                      await data.guest.merge(sessionId);
                    } catch {
                      /* ignore — proceed anyway */
                    }
                    setImporting(false);
                    setShowMigration(false);
                  }}
                  disabled={importing}
                  className="rounded-full bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {importing ? 'Importing…' : 'Import Journey'}
                </button>
                <button
                  onClick={() => {
                    data.guest.deleteSession(sessionId).catch(() => {});
                    setShowMigration(false);
                  }}
                  className="rounded-full border border-neutral-300 bg-white px-4 py-2 text-sm font-medium text-neutral-600 hover:border-indigo-400 hover:text-indigo-600"
                >
                  Start Fresh
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Mode toggle */}
      <div className="mb-5 flex rounded-full bg-neutral-100 p-0.5">
        <button
          onClick={() => setMode('signup')}
          className={`flex-1 rounded-full px-4 py-2 text-sm font-medium transition ${mode === 'signup' ? 'bg-white text-indigo-600 shadow-sm' : 'text-neutral-500'}`}
        >
          Create account
        </button>
        <button
          onClick={() => setMode('login')}
          className={`flex-1 rounded-full px-4 py-2 text-sm font-medium transition ${mode === 'login' ? 'bg-white text-indigo-600 shadow-sm' : 'text-neutral-500'}`}
        >
          Login
        </button>
      </div>

      {mode === 'signup' ? (
        <form onSubmit={submitSignup} className="space-y-4">
          <Field label="Full name" icon={<User className="size-4" />}>
            <input required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Your full name" className="w-full bg-transparent text-sm outline-none" />
          </Field>
          <Field label="Email address" icon={<Mail className="size-4" />}>
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="w-full bg-transparent text-sm outline-none" />
          </Field>
          <Field label="Phone (optional)" icon={<Phone className="size-4" />}>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91…" className="w-full bg-transparent text-sm outline-none" />
          </Field>
          <Field label="Password" icon={<Lock className="size-4" />}>
            <input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters" className="w-full bg-transparent text-sm outline-none" />
          </Field>
          <Field label="Confirm password" icon={<Lock className="size-4" />}>
            <input type="password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Re-enter password" className="w-full bg-transparent text-sm outline-none" />
          </Field>

          {/* Google signup (not configured) */}
          <button type="button" onClick={() => setError('Google signup is not configured yet. Please use email signup.')}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-neutral-200 bg-white px-4 py-2.5 text-sm font-medium text-neutral-600 hover:bg-neutral-50">
            <span className="text-base">G</span> Continue with Google
          </button>

          {/* Terms */}
          <label className="flex items-start gap-2 text-xs text-neutral-500">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 size-4 rounded accent-indigo-600" />
            <span>I agree to the <a href="#" className="font-medium text-indigo-600 hover:underline">Terms of Service</a> and <a href="#" className="font-medium text-indigo-600 hover:underline">Privacy Policy</a>.</span>
          </label>

          {error && <p className="flex items-center gap-1.5 text-sm text-rose-600"><AlertTriangle className="size-4" /> {error}</p>}

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? 'Creating account…' : 'Create My Account'}
          </Button>

          <p className="text-center text-sm text-neutral-500">
            Already have an account?{' '}
            <button onClick={() => setMode('login')} className="font-medium text-indigo-600 hover:underline">Login</button>
          </p>
        </form>
      ) : (
        <div className="space-y-4">
          {!showMerge ? (
            <form onSubmit={submitLogin} className="space-y-4">
              <Field label="Email" icon={<Mail className="size-4" />}>
                <input type="email" required value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} placeholder="you@example.com" className="w-full bg-transparent text-sm outline-none" />
              </Field>
              <Field label="Password" icon={<Lock className="size-4" />}>
                <input type="password" required value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} placeholder="••••••••" className="w-full bg-transparent text-sm outline-none" />
              </Field>
              {loginError && <p className="flex items-center gap-1.5 text-sm text-rose-600"><AlertTriangle className="size-4" /> {loginError}</p>}
              <Button type="submit" className="w-full" disabled={loginLoading}>
                {loginLoading ? 'Signing in…' : 'Sign in'}
              </Button>
              <p className="text-center text-sm text-neutral-500">
                New here?{' '}
                <button onClick={() => setMode('signup')} className="font-medium text-indigo-600 hover:underline">Create an account</button>
              </p>
            </form>
          ) : (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
              <div className="flex items-start gap-3">
                <ShieldCheck className="mt-0.5 size-5 text-amber-600" />
                <div>
                  <h3 className="font-semibold text-neutral-800">Merge your guest assessment?</h3>
                  <p className="mt-1 text-sm text-neutral-600">
                    We found a guest assessment with your saved preferences, colleges and recommendations. Would you like to merge it into your existing account? Your current data will not be overwritten.
                  </p>
                  <div className="mt-4 flex gap-2">
                    <Button onClick={doMerge} disabled={merging}>
                      {merging ? 'Merging…' : 'Merge guest data'}
                    </Button>
                    <Button variant="secondary" onClick={discardGuest} disabled={merging}>
                      Discard guest data
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Field({ label, icon, children }: { label: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium text-neutral-500">{label}</span>
      <div className="flex items-center gap-2 rounded-xl border border-neutral-200 bg-white px-3 py-2.5 focus-within:border-indigo-400 focus-within:ring-2 focus-within:ring-indigo-100">
        <span className="text-neutral-400">{icon}</span>
        {children}
      </div>
    </label>
  );
}
