// ============================================================================
// ASK JUNO — App shell (guest-first onboarding)
// ============================================================================
// Guest-first flow for logged-out visitors:
//   Landing → Guest Journey (chat + explore) → Signup → Dashboard
// Logged-in users get the sidebar + dashboard screens. All screens connect to
// the backend API (database as source of truth).
// ============================================================================
import { useState } from 'react';
import { AuthProvider, useAuth } from './lib/auth';
import { MobileNav, NAV_ITEMS, Sidebar, type NavKey } from './components/Sidebar';
import { Landing } from './components/Landing';
import { JourneyFlow } from './components/JourneyFlow';
import { GuestCounsellor } from './components/GuestCounsellor';
import { SignupScreen } from './components/SignupScreen';
import { Dashboard } from './components/Dashboard';
import { Profile } from './components/Profile';
import { MyColleges } from './components/MyColleges';
import { Compare } from './components/Compare';
import { ScholarshipsScreen } from './components/ScholarshipsScreen';
import { Applications } from './components/Applications';
import { Documents } from './components/Documents';
import { Settings } from './components/Settings';
import { Counsellor } from './components/Counsellor';
import type { StudentProfile } from './types';

type GuestView = 'landing' | 'flow' | 'guest' | 'signup';
type View = GuestView | NavKey;

function AppShell() {
  const { user, loading, logout, authError, refresh } = useAuth();
  const [view, setView] = useState<View>('landing');
  const [signupProfile, setSignupProfile] = useState<StudentProfile | null>(null);
  const [signupSessionId, setSignupSessionId] = useState<string>('');
  const guestSignupPending = !!user && view === 'signup';

  const handleLogout = () => {
    logout();
    setSignupProfile(null);
    setSignupSessionId('');
    setView('landing');
  };

  if (loading) {
    return (
      <div className="grid min-h-full place-items-center bg-[#f6f5f2]">
        <div className="flex items-center gap-3 text-sm text-neutral-400">
          <span className="size-4 animate-pulse rounded-full bg-indigo-400" /> Loading Ask Juno…
        </div>
      </div>
    );
  }

  // ---- Logged-in: sidebar + dashboard screens ----
  if (user && !guestSignupPending) {
    const navigate = (k: NavKey) => setView(k);
    const activeView = NAV_ITEMS.some((item) => item.key === view)
      ? view as NavKey
      : 'dashboard';
    return (
      <div className="flex min-h-full bg-[#f6f5f2] md:h-full">
        <Sidebar active={activeView} onNavigate={navigate} onLogout={handleLogout} userName={user.fullName} />
        <main className="min-w-0 flex-1 overflow-y-auto">
          <MobileNav active={activeView} onNavigate={navigate} />
          <div className="min-h-full p-4 sm:p-6 lg:p-8">
            {activeView === 'dashboard' && <Dashboard onNavigate={navigate} />}
            {activeView === 'counsellor' && <Counsellor onNavigate={navigate} />}
            {activeView === 'profile' && <Profile />}
            {activeView === 'colleges' && <MyColleges onNavigate={navigate} />}
            {activeView === 'compare' && <Compare onNavigate={navigate} />}
            {activeView === 'scholarships' && <ScholarshipsScreen />}
            {activeView === 'applications' && <Applications onNavigate={navigate} />}
            {activeView === 'documents' && <Documents />}
            {activeView === 'settings' && <Settings onLogout={handleLogout} />}
          </div>
        </main>
      </div>
    );
  }

  // ---- Guest-first flow ----
  const startFlow = () => setView('flow');
  const startGuest = () => setView('guest');

  const onSignupReady = (profile: StudentProfile, sessionId: string) => {
    setSignupProfile(profile);
    setSignupSessionId(sessionId);
    setView('signup');
  };

  const onLoggedIn = () => {
    // The auth user is set; re-render will show the dashboard.
    setView('dashboard');
  };

  return (
    <div className="min-h-full bg-[#f6f5f2]">
      <header className="border-b border-neutral-200 bg-white/80 backdrop-blur sticky top-0 z-10">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="grid h-8 w-8 place-items-center rounded-full bg-indigo-600 font-serif text-base text-white">J</div>
            <div className="text-left">
              <h1 className="font-serif text-base font-semibold leading-none">Ask Juno</h1>
              <p className="text-[11px] text-neutral-500">AI admission guidance</p>
            </div>
          </div>
          {!guestSignupPending && (
            <button
              onClick={startFlow}
              className="rounded-full bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700"
            >
              Start journey
            </button>
          )}
        </div>
      </header>

      {authError && (
        <div role="alert" className="mx-auto mt-4 flex max-w-5xl items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <span>{authError}</span>
          <button onClick={() => void refresh()} className="shrink-0 font-semibold underline">Retry</button>
        </div>
      )}

      <main className="mx-auto w-full max-w-5xl px-5 py-6">
        {view === 'landing' && <Landing onStart={startFlow} />}

        {view === 'flow' && <JourneyFlow onStart={startGuest} />}

        {view === 'guest' && <GuestCounsellor onSignupReady={onSignupReady} />}

        {view === 'signup' && signupProfile && signupSessionId && (
          <SignupScreen profile={signupProfile} sessionId={signupSessionId} onLoggedIn={onLoggedIn} />
        )}
      </main>

      <footer className="px-5 py-4 text-center text-[11px] text-neutral-400">
        By continuing you agree to our Terms. Your details stay private.
        Ask Juno uses actual college data — recommendations are estimates, not admission guarantees.
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}
