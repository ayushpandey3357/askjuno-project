// ============================================================================
// ASK JUNO — App shell (guest-first onboarding)
// ============================================================================
// Guest-first flow for logged-out visitors:
//   Landing → Guest Journey (chat + explore) → Summary → Signup →
//   Report Delivery (email/WhatsApp) → Dashboard
// Logged-in users get the sidebar + dashboard screens. All screens connect to
// the backend API (database as source of truth).
// ============================================================================
import { useState } from 'react';
import { AuthProvider, useAuth } from './lib/auth';
import { Sidebar, type NavKey } from './components/Sidebar';
import { Landing } from './components/Landing';
import { JourneyFlow } from './components/JourneyFlow';
import { GuestCounsellor } from './components/GuestCounsellor';
import { SummaryScreen } from './components/SummaryScreen';
import { SignupScreen } from './components/SignupScreen';
import { ReportDelivery } from './components/ReportDelivery';
import { Dashboard } from './components/Dashboard';
import { Profile } from './components/Profile';
import { MyColleges } from './components/MyColleges';
import { Compare } from './components/Compare';
import { ScholarshipsScreen } from './components/ScholarshipsScreen';
import { Applications } from './components/Applications';
import { Documents } from './components/Documents';
import { DownloadReports } from './components/DownloadReports';
import { Settings } from './components/Settings';
import { Counsellor } from './components/Counsellor';
import { JourneyView } from './components/JourneyView';
import { ExamsView } from './components/ExamsView';
import { LoansView } from './components/LoansView';
import type { Recommendation, StudentProfile } from './types';

type GuestView = 'landing' | 'flow' | 'guest' | 'summary' | 'signup' | 'reportDelivery';
type View = GuestView | NavKey;

function AppShell() {
  const { user, loading, logout } = useAuth();
  const [view, setView] = useState<View>('landing');
  const [signupProfile, setSignupProfile] = useState<StudentProfile | null>(null);
  const [signupSessionId, setSignupSessionId] = useState<string>('');
  const [summaryProfile, setSummaryProfile] = useState<StudentProfile | null>(null);
  const [summaryRecs, setSummaryRecs] = useState<Recommendation[]>([]);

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
  if (user) {
    const navigate = (k: NavKey) => setView(k);
    return (
      <div className="flex h-full bg-[#f6f5f2]">
        <Sidebar active={view as NavKey} onNavigate={navigate} onLogout={logout} userName={user.fullName} />
        <main className="flex-1 overflow-y-auto">
          <div className="min-h-full p-6 lg:p-8">
            {view === 'dashboard' && <Dashboard onNavigate={navigate} />}
            {view === 'counsellor' && <Counsellor onNavigate={navigate} />}
            {view === 'journey' && <JourneyView onNavigate={navigate} />}
            {view === 'profile' && <Profile />}
            {view === 'exams' && <ExamsView />}
            {view === 'colleges' && <MyColleges onNavigate={navigate} />}
            {view === 'compare' && <Compare onNavigate={navigate} />}
            {view === 'scholarships' && <ScholarshipsScreen />}
            {view === 'loans' && <LoansView />}
            {view === 'applications' && <Applications onNavigate={navigate} />}
            {view === 'documents' && <Documents />}
            {view === 'reports' && <DownloadReports />}
            {view === 'settings' && <Settings />}
          </div>
        </main>
      </div>
    );
  }

  // ---- Guest-first flow ----
  const startFlow = () => setView('flow');
  const startGuest = () => setView('guest');

  // Guest has completed the assessment → show the personalised summary first.
  const onSignupReady = (profile: StudentProfile, sessionId: string, recs: Recommendation[] = []) => {
    setSummaryProfile(profile);
    setSummaryRecs(recs);
    setSignupProfile(profile);
    setSignupSessionId(sessionId);
    setView('summary');
  };

  // From the summary, proceed to signup.
  const onSummarySignup = () => setView('signup');

  // After signup/login → report delivery, then dashboard.
  const onLoggedIn = () => setView('reportDelivery');
  const onDeliveryDone = () => setView('dashboard');

  return (
    <div className="min-h-full bg-[#f6f5f2]">
      <header className="border-b border-neutral-200 bg-white/80 backdrop-blur sticky top-0 z-10">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-3.5">
          <button onClick={() => setView('landing')} className="flex items-center gap-2.5">
            <div className="grid h-8 w-8 place-items-center rounded-full bg-indigo-600 font-serif text-base text-white">J</div>
            <div className="text-left">
              <h1 className="font-serif text-base font-semibold leading-none">Ask Juno</h1>
              <p className="text-[11px] text-neutral-500">AI admission guidance</p>
            </div>
          </button>
          <button
            onClick={startFlow}
            className="rounded-full bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700"
          >
            Start journey
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl px-5 py-6">
        {view === 'landing' && <Landing onStart={startFlow} />}

        {view === 'flow' && <JourneyFlow onStart={startGuest} />}

        {view === 'guest' && <GuestCounsellor onSignupReady={onSignupReady} />}

        {view === 'summary' && summaryProfile && (
          <SummaryScreen profile={summaryProfile} recommendations={summaryRecs} onSignup={onSummarySignup} />
        )}

        {view === 'signup' && signupProfile && signupSessionId && (
          <SignupScreen profile={signupProfile} sessionId={signupSessionId} onLoggedIn={onLoggedIn} />
        )}

        {view === 'reportDelivery' && <ReportDelivery onDone={onDeliveryDone} />}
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
