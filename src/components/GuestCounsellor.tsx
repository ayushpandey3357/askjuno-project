// ============================================================================
// ASK JUNO — Guest Counsellor (guest-first onboarding, no auth required)
// ============================================================================
// Manages the guest session lifecycle: creates a guest session in the database
// on mount, retrieves prior progress on refresh, persists every step, and shows
// the chat + an exploration view (recommendations, compare, scholarships)
// before the student signs up. The database is the source of truth; only the
// session ID is stored client-side.
// ============================================================================
import { useEffect, useRef, useState } from 'react';
import { MessageSquare, ArrowLeft, Sparkles } from 'lucide-react';
import { ChatCounsellor } from './ChatCounsellor';
import { GuestExplore } from './GuestExplore';
import { data } from '../lib/store';
import { type GuestSessionData } from '../lib/api';
import { Card } from './ui';
import type { Recommendation, StudentProfile } from '../types';

const SESSION_KEY = 'askjuno_guest_session';

function emptyProfile(): StudentProfile {
  return {
    destination: '', location: '', level: '', course: '', budget: '',
    budgetCurrency: 'INR', totalBudget: '', hostelBudget: '',
    needsScholarship: false, marks: '', marksUploaded: false,
    extractedMarks: '', marksVerified: false, accommodation: '',
    parentJourney: false,
    foodPreference: '',
    examName: '', highestQualification: '', examinationName: '',
    passingYear: '', entranceExam: '', entranceScore: '',
    studentName: '', studentEmail: '', phone: '', services: [],
  };
}

// Map guest session → StudentProfile.
function fromSession(s: GuestSessionData): StudentProfile {
  const p = emptyProfile();
  p.destination = (s.destination || '') as StudentProfile['destination'];
  p.location = s.preferredCity || s.preferredState || s.preferredCountry || '';
  p.level = (s.programmeLevel || '') as StudentProfile['level'];
  p.course = (s.preferredCourse || '') as StudentProfile['course'];
  p.budget = s.annualTuitionBudget != null ? s.annualTuitionBudget : '';
  p.totalBudget = s.totalBudget != null ? s.totalBudget : '';
  p.hostelBudget = s.accommodationBudget != null ? s.accommodationBudget : '';
  p.accommodation = (s.accommodationType || '') as StudentProfile['accommodation'];
  if (s.services) p.services = s.services.split(',').filter(Boolean);
  p.needsScholarship = s.needsScholarship;
  p.marks = s.marks != null ? s.marks : '';
  p.examName = s.examinationName || '';
  p.passingYear = s.passingYear || '';
  p.entranceScore = s.entranceScore != null ? s.entranceScore : '';
  p.studentName = s.fullName || '';
  p.studentEmail = s.email || '';
  p.phone = s.phone || '';
  return p;
}

// Persist profile + saved colleges to the guest session (debounced).
function buildPersistPayload(profile: StudentProfile, saved: Set<string>, compare: string[], recIds: string[]) {
  return {
    sessionId: '',
    profile: {
      studentName: profile.studentName, studentEmail: profile.studentEmail, phone: profile.phone,
      destination: profile.destination, level: profile.level, course: profile.course,
      budget: profile.budget, totalBudget: profile.totalBudget, hostelBudget: profile.hostelBudget,
      accommodation: profile.accommodation, services: profile.services, needsScholarship: profile.needsScholarship,
      marks: profile.marks, examName: profile.examName, passingYear: profile.passingYear,
      entranceScore: profile.entranceScore,
    },
    savedCollegeIds: Array.from(saved).join(','),
    comparedCollegeIds: compare.join(','),
    recommendationIds: recIds.join(','),
    progress: { currentStep: nextStep(profile), completedSteps: completedSteps(profile) },
  };
}

function completedSteps(profile: StudentProfile): string {
  const done: string[] = [];
  if (profile.destination) done.push('destination');
  if (profile.location) done.push('location');
  if (profile.level) done.push('programme');
  if (profile.course) done.push('course');
  if (profile.marks || profile.marksUploaded || profile.examName) done.push('scorecard');
  if (profile.budget) done.push('budget');
  if (profile.accommodation) done.push('accommodation');
  if (profile.services.length > 0) done.push('services');
  return done.join(',');
}

function nextStep(profile: StudentProfile): string {
  if (!profile.destination) return 'destination';
  if (!profile.location) return 'location';
  if (!profile.level) return 'programme';
  if (!profile.course) return 'course';
  if (!(profile.marks || profile.marksUploaded || profile.examName)) return 'scorecard';
  if (!profile.budget) return 'budget';
  if (!profile.accommodation) return 'accommodation';
  if (profile.services.length === 0) return 'services';
  return 'colleges';
}

export function GuestCounsellor({
  onSignupReady,
}: {
  onSignupReady: (profile: StudentProfile, sessionId: string, recs?: Recommendation[]) => void;
}) {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<StudentProfile>(emptyProfile());
  const [saved, setSaved] = useState<Set<string>>(new Set());
  const [recs, setRecs] = useState<Recommendation[]>([]);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showExplore, setShowExplore] = useState(false);
  const sessionIdRef = useRef<string>('');
  const persistTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Initialise / restore guest session.
  useEffect(() => {
    let cancelled = false;
    const existingId = localStorage.getItem(SESSION_KEY);
    const init = async () => {
      try {
        let id = existingId;
        if (!id) {
          const created = await data.guest.createSession();
          id = created.sessionId;
          localStorage.setItem(SESSION_KEY, id);
        } else {
          const res = await data.guest.getSession(id);
          if (!res.success) {
            // expired — create fresh
            const created = await data.guest.createSession();
            id = created.sessionId;
            localStorage.setItem(SESSION_KEY, id);
          } else if (res.session) {
            sessionIdRef.current = res.session.id;
            setProfile(fromSession(res.session));
            if (res.session.savedCollegeIds) setSaved(new Set(res.session.savedCollegeIds.split(',').filter(Boolean)));
            // If the guest already completed to recommendations, skip to explore.
            if ((res.session.completedSteps || '').includes('services') && res.session.recommendationIds) {
              setShowExplore(true);
            }
            setLoading(false);
            return;
          }
        }
        sessionIdRef.current = id;
      } catch {
        // Fallback: create a new session
        const created = await data.guest.createSession().catch(() => null);
        if (created) {
          localStorage.setItem(SESSION_KEY, created.sessionId);
          sessionIdRef.current = created.sessionId;
        }
      }
      if (!cancelled) setLoading(false);
    };
    init();
    return () => { cancelled = true; };
  }, []);

  // Debounced persistence of profile + saved/compare/recs.
  useEffect(() => {
    if (!sessionIdRef.current) return;
    if (persistTimer.current) clearTimeout(persistTimer.current);
    persistTimer.current = setTimeout(() => {
      const payload = buildPersistPayload(profile, saved, compareIds, recs.map((r) => r.college.id));
      payload.sessionId = sessionIdRef.current;
      data.guest.updateSession(payload).catch(() => {});
    }, 600);
    return () => { if (persistTimer.current) clearTimeout(persistTimer.current); };
  }, [profile, saved, compareIds, recs]);

  const handleRecommendations = (newRecs: Recommendation[]) => {
    setRecs(newRecs);
    setShowExplore(true);
  };

  const handleComplete = (finalProfile: StudentProfile) => {
    // Persist final state (including student details) immediately.
    const payload = buildPersistPayload(finalProfile, saved, compareIds, recs.map((r) => r.college.id));
    payload.sessionId = sessionIdRef.current;
    data.guest.updateSession(payload).catch(() => {});
    onSignupReady(finalProfile, sessionIdRef.current, recs);
  };

  if (loading) {
    return <div className="mx-auto max-w-3xl py-16 text-center text-sm text-neutral-400">Loading your session…</div>;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      {/* View toggle */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="grid h-8 w-8 place-items-center rounded-full bg-indigo-600 font-serif text-base text-white">J</div>
          <div>
            <div className="text-sm font-semibold text-neutral-800">Ask Juno — Guest Journey</div>
            <div className="text-[11px] text-neutral-400">Complete your assessment, explore, then sign up</div>
          </div>
        </div>
        {showExplore && (
          <button
            onClick={() => setShowExplore(false)}
            className="flex items-center gap-1.5 rounded-full border border-neutral-200 px-3 py-1.5 text-xs font-medium text-neutral-600 hover:border-indigo-400 hover:text-indigo-600"
          >
            <ArrowLeft className="size-3.5" /> Back to chat
          </button>
        )}
      </div>

      {showExplore ? (
        <GuestExplore
          recommendations={recs}
          profile={profile}
          saved={saved}
          onToggleSave={(id) =>
            setSaved((s) => {
              const n = new Set(s);
              if (n.has(id)) n.delete(id);
              else n.add(id);
              return n;
            })
          }
          onStartSignup={() => handleComplete(profile)}
        />
      ) : (
        <ChatCounsellor
          profile={profile}
          setProfile={setProfile}
          saved={saved}
          setSaved={setSaved}
          onOpenDetails={() => {}}
          onOpenCompare={(cs) => {
            const ids = cs.map((c) => c.id);
            setCompareIds((prev) => Array.from(new Set([...prev, ...ids])).slice(-3));
            setShowExplore(true);
          }}
          onOpenScholarships={() => setShowExplore(true)}
          mode="guest"
          onComplete={handleComplete}
          onRecommendationsReady={handleRecommendations}
        />
      )}

      {/* Guest badge */}
      <Card className="flex items-center gap-2 p-3 text-xs text-neutral-500">
        <Sparkles className="size-4 text-indigo-400" />
        You're exploring as a guest. Your progress is saved securely — create a free account to keep it permanently.
      </Card>
    </div>
  );
}

export { MessageSquare };
