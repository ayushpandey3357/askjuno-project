// ============================================================================
// ASK JUNO — authentication screens (login / register / reset)
// ============================================================================
import { useState } from 'react';
import { Mail, Lock, User, ArrowLeft, Sparkles } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { data } from '../lib/store';
import { Button } from './ui';

type Mode = 'login' | 'register' | 'forgot' | 'reset';

export function AuthScreen({ onBack }: { onBack: () => void }) {
  const [mode, setMode] = useState<Mode>('login');
  return (
    <div className="grid min-h-full lg:grid-cols-2">
      {/* Left brand panel */}
      <div className="relative hidden bg-neutral-900 lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="flex items-center gap-2.5">
          <div className="grid h-9 w-9 place-items-center rounded-lg bg-indigo-500 font-serif text-lg text-white">J</div>
          <span className="font-serif text-lg font-semibold text-white">Ask Juno</span>
        </div>
        <div>
          <h2 className="font-serif text-3xl font-semibold leading-tight text-white">
            Your personal AI admission counsellor.
          </h2>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-neutral-300">
            Build a persistent admission profile, get honest college recommendations,
            track applications and scholarships — all in one secure account.
          </p>
          <div className="mt-8 flex flex-wrap gap-2">
            {['Persistent profile', 'Real college data', 'Secure account', 'CSV & email reports'].map((t) => (
              <span key={t} className="rounded-full border border-neutral-700 bg-neutral-800 px-3 py-1 text-xs text-neutral-300">
                {t}
              </span>
            ))}
          </div>
        </div>
        <p className="text-xs text-neutral-500">By signing up you agree to our Terms. Your data is private to your account.</p>
      </div>

      {/* Right form panel */}
      <div className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-sm">
          <button onClick={onBack} className="mb-6 flex items-center gap-1.5 text-sm text-neutral-500 hover:text-indigo-600">
            <ArrowLeft className="size-4" /> Back
          </button>

          {mode === 'login' && <LoginForm onSwitch={(m) => setMode(m)} />}
          {mode === 'register' && <RegisterForm onSwitch={(m) => setMode(m)} />}
          {mode === 'forgot' && <ForgotForm onSwitch={(m) => setMode(m)} />}
          {mode === 'reset' && <ResetForm onSwitch={(m) => setMode(m)} />}
        </div>
      </div>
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

function LoginForm({ onSwitch }: { onSwitch: (m: Mode) => void }) {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="mb-6 flex items-center gap-2">
        <Sparkles className="size-5 text-indigo-500" />
        <h1 className="text-xl font-semibold text-neutral-800">Welcome back</h1>
      </div>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Email" icon={<Mail className="size-4" />}>
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com" className="w-full bg-transparent text-sm outline-none" />
        </Field>
        <Field label="Password" icon={<Lock className="size-4" />}>
          <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••" className="w-full bg-transparent text-sm outline-none" />
        </Field>
        {error && <p className="text-sm text-rose-600">{error}</p>}
        <div className="flex justify-end">
          <button type="button" onClick={() => onSwitch('forgot')} className="text-xs font-medium text-indigo-600 hover:underline">
            Forgot password?
          </button>
        </div>
        <Button type="submit" className="w-full" >{loading ? 'Signing in…' : 'Sign in'}</Button>
      </form>
      <p className="mt-6 text-center text-sm text-neutral-500">
        No account?{' '}
        <button onClick={() => onSwitch('register')} className="font-medium text-indigo-600 hover:underline">
          Create one
        </button>
      </p>
    </div>
  );
}

function RegisterForm({ onSwitch }: { onSwitch: (m: Mode) => void }) {
  const { register } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await register(fullName, email, password);
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  if (done) {
    return (
      <div className="text-center">
        <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-full bg-emerald-50 text-emerald-600">✓</div>
        <h1 className="text-xl font-semibold text-neutral-800">Account created</h1>
        <p className="mt-2 text-sm text-neutral-500">
          We sent a verification link to your email. You can sign in now —
          verification is not required to use the platform.
        </p>
        <Button className="mt-6 w-full" onClick={() => onSwitch('login')}>Sign in</Button>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6 flex items-center gap-2">
        <Sparkles className="size-5 text-indigo-500" />
        <h1 className="text-xl font-semibold text-neutral-800">Create your account</h1>
      </div>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Full name" icon={<User className="size-4" />}>
          <input type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)}
            placeholder="Your full name" className="w-full bg-transparent text-sm outline-none" />
        </Field>
        <Field label="Email" icon={<Mail className="size-4" />}>
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com" className="w-full bg-transparent text-sm outline-none" />
        </Field>
        <Field label="Password" icon={<Lock className="size-4" />}>
          <input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 6 characters" className="w-full bg-transparent text-sm outline-none" />
        </Field>
        {error && <p className="text-sm text-rose-600">{error}</p>}
        <Button type="submit" className="w-full">{loading ? 'Creating…' : 'Create account'}</Button>
      </form>
      <p className="mt-6 text-center text-sm text-neutral-500">
        Already have an account?{' '}
        <button onClick={() => onSwitch('login')} className="font-medium text-indigo-600 hover:underline">
          Sign in
        </button>
      </p>
    </div>
  );
}

function ForgotForm({ onSwitch }: { onSwitch: (m: Mode) => void }) {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await data.auth.forgotPassword(email);
      setMessage(res.message || 'If an account exists, a reset link has been sent.');
      if (res.resetToken) {
        onSwitch('reset');
        sessionStorage.setItem('askjuno_reset_token', res.resetToken);
      }
    } catch {
      setMessage('If an account exists, a reset link has been sent.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <h1 className="mb-6 text-xl font-semibold text-neutral-800">Reset password</h1>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Email" icon={<Mail className="size-4" />}>
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com" className="w-full bg-transparent text-sm outline-none" />
        </Field>
        {message && <p className="text-sm text-emerald-600">{message}</p>}
        <Button type="submit" className="w-full">{loading ? 'Sending…' : 'Send reset link'}</Button>
      </form>
      <p className="mt-6 text-center text-sm text-neutral-500">
        <button onClick={() => onSwitch('login')} className="font-medium text-indigo-600 hover:underline">
          Back to sign in
        </button>
      </p>
    </div>
  );
}

function ResetForm({ onSwitch }: { onSwitch: (m: Mode) => void }) {
  const [token, setToken] = useState(sessionStorage.getItem('askjuno_reset_token') || '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const res = await data.auth.resetPassword(token, password);
      if (res.success) setDone(true);
      else setError(res.message || 'Reset failed.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reset failed.');
    }
  };

  if (done) {
    return (
      <div className="text-center">
        <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-full bg-emerald-50 text-emerald-600">✓</div>
        <h1 className="text-xl font-semibold text-neutral-800">Password reset</h1>
        <p className="mt-2 text-sm text-neutral-500">Your password has been updated.</p>
        <Button className="mt-6 w-full" onClick={() => onSwitch('login')}>Sign in</Button>
      </div>
    );
  }

  return (
    <div>
      <h1 className="mb-6 text-xl font-semibold text-neutral-800">New password</h1>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Reset token" icon={<Lock className="size-4" />}>
          <input required value={token} onChange={(e) => setToken(e.target.value)}
            placeholder="Paste your reset token" className="w-full bg-transparent text-sm outline-none" />
        </Field>
        <Field label="New password" icon={<Lock className="size-4" />}>
          <input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 6 characters" className="w-full bg-transparent text-sm outline-none" />
        </Field>
        {error && <p className="text-sm text-rose-600">{error}</p>}
        <Button type="submit" className="w-full">Reset password</Button>
      </form>
      <p className="mt-6 text-center text-sm text-neutral-500">
        <button onClick={() => onSwitch('login')} className="font-medium text-indigo-600 hover:underline">
          Back to sign in
        </button>
      </p>
    </div>
  );
}
