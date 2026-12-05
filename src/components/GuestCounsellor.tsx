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
import { api, type GuestSessionData } from '../lib/api';
import { Card } from './ui';
import type { Recommendation, StudentProfile } from '../types';
import { getCompletedJourneySteps, getNextJourneyStep } from '../lib/journey';
import { getColleges } from '../lib/collegeService';
import { recommend } from '../lib/recommender';

const SESSION_KEY = 'askjuno_guest_session';
let guestSessionCreation: Promise<string> | null = null;

function createGuestSession(): Promise<string> {
  if (!guestSessionCreation) {
    guestSessionCreation = api.guest.createSession()
      .then(({ sessionId }) => {
        localStorage.setItem(SESSION_KEY, sessionId);
        return sessionId;
      })
      .finally(() => { guestSessionCreation = null; });
  }
  return guestSessionCreation;
}

function emptyProfile(): StudentProfile {
  return {
    destination: '', location: '', level: '', course: '', budget: '',
    budgetCurrency: 'INR', totalBudget: '', hostelBudget: '',
    needsScholarship: false, marks: '', marksUploaded: false,
    extractedMarks: '', marksVerified: false, accommodation: '',
    examName: '', passingYear: '', entranceScore: '',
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
  return getCompletedJourneySteps(profile).join(',');
}

function nextStep(profile: StudentProfile): string {
  return getNextJourneyStep(profile);
}

export function GuestCounsellor({
  onSignupReady,
}: {
  onSignupReady: (profile: StudentProfile, sessionId: string) => void;
}) {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<StudentProfile>(emptyProfile());
  const [saved, setSaved] = useState<Set<string>>(new Set());
  const [recs, setRecs] = useState<Recommendation[]>([]);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showExplore, setShowExplore] = useState(false);
  const [sessionError, setSessionError] = useState('');
  const [retryMode, setRetryMode] = useState<'initialize' | 'save' | 'signup'>('initialize');
  const [pendingSignupProfile, setPendingSignupProfile] = useState<StudentProfile | null>(null);
  const [initAttempt, setInitAttempt] = useState(0);
  const profileRef = useRef(profile);
  const hasRestoredSessionRef = useRef(false);
  const sessionIdRef = useRef<string>('');
  const persistTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Initialise / restore guest session.
  useEffect(() => {
    let cancelled = false;
    const init = async () => {
      setSessionError('');
      setRetryMode('initialize');
      try {
        const existingId = localStorage.getItem(SESSION_KEY);
        let id = existingId || await createGuestSession();
        if (existingId) {
          const res = await api.guest.getSession(existingId);
          if (!res.success) {
            id = await createGuestSession();
          } else if (res.session) {
            if (cancelled) return;
            const restoredProfile = hasRestoredSessionRef.current ? profileRef.current : fromSession(res.session);
            sessionIdRef.current = res.session.id;
            if (!hasRestoredSessionRef.current) {
              profileRef.current = restoredProfile;
              setProfile(restoredProfile);
            }
            if (!hasRestoredSessionRef.current && res.session.savedCollegeIds) {
              setSaved(new Set(res.session.savedCollegeIds.split(',').filter(Boolean)));
            }
            if (!hasRestoredSessionRef.current && res.session.comparedCollegeIds) {
              setCompareIds(res.session.comparedCollegeIds.split(',').filter(Boolean).slice(-3));
            }
            hasRestoredSessionRef.current = true;
            const recommendationIds = (res.session.recommendationIds || '').split(',').filter(Boolean);
            if ((res.session.completedSteps || '').split(',').includes('services') && recommendationIds.length) {
              try {
                const colleges = await getColleges({
                  destination: restoredProfile.destination || 'Both',
                  location: restoredProfile.location,
                  level: restoredProfile.level,
                  course: restoredProfile.course,
                  budget: Number(restoredProfile.budget) || 0,
                  marks: restoredProfile.marks !== '' ? Number(restoredProfile.marks) : undefined,
                });
                const ranked = recommend(colleges, restoredProfile);
                const byId = new Map(ranked.map((recommendation) => [recommendation.college.id, recommendation]));
                const restored = recommendationIds
                  .map((id) => byId.get(id))
                  .filter((recommendation): recommendation is Recommendation => recommendation !== undefined);
                if (!cancelled && restored.length) {
                  setRecs(restored);
                  setShowExplore(true);
                }
              } catch {
                if (!cancelled) {
                  setRetryMode('initialize');
                  setSessionError('Your preferences were restored, but recommendations could not be refreshed. You can continue in chat.');
                }
              }
            }
            return;
          }
        }
        if (cancelled) return;
        sessionIdRef.current = id;
      } catch (error) {
        if (!cancelled) {
          setSessionError(error instanceof Error ? error.message : 'Could not load your saved guest session.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    init();
    return () => { cancelled = true; };
  }, [initAttempt]);

  // Debounced persistence of profile + saved/compare/recs.
  useEffect(() => {
    if (!sessionIdRef.current) return;
    if (persistTimer.current) clearTimeout(persistTimer.current);
    persistTimer.current = setTimeout(() => {
      const payload = buildPersistPayload(profile, saved, compareIds, recs.map((r) => r.college.id));
      payload.sessionId = sessionIdRef.current;
      api.guest.updateSession(payload).then(() => setSessionError('')).catch(() => {
        setRetryMode('save');
        setSessionError('Your latest changes could not be saved. Check your connection and retry.');
      });
    }, 600);
    return () => { if (persistTimer.current) clearTimeout(persistTimer.current); };
  }, [profile, saved, compareIds, recs]);

  const handleRecommendations = (newRecs: Recommendation[]) => {
    setRecs(newRecs);
    setShowExplore(true);
  };

  const handleComplete = async (finalProfile: StudentProfile) => {
    if (!sessionIdRef.current) {
      setRetryMode('initialize');
      setSessionError('Your guest session is unavailable. Retry saving before creating your account.');
      return;
    }
    setPendingSignupProfile(finalProfile);
    // Persist final state (including student details) immediately.
    const payload = buildPersistPayload(finalProfile, saved, compareIds, recs.map((r) => r.college.id));
    payload.sessionId = sessionIdRef.current;
    try {
      await api.guest.updateSession(payload);
    } catch {
      setRetryMode('signup');
      setSessionError('Your latest changes could not be saved. Check your connection and retry.');
      return;
    }
    setPendingSignupProfile(null);
    onSignupReady(finalProfile, sessionIdRef.current);
  };

  const retrySave = async () => {
    if (!sessionIdRef.current) {
      setInitAttempt((attempt) => attempt + 1);
      return;
    }
    const payload = buildPersistPayload(profile, saved, compareIds, recs.map((r) => r.college.id));
    payload.sessionId = sessionIdRef.current;
    try {
      await api.guest.updateSession(payload);
      setSessionError('');
      setRetryMode('initialize');
    } catch {
      setRetryMode('save');
      setSessionError('Your latest changes could not be saved. Check your connection and retry.');
    }
  };

  const retry = () => {
    if (retryMode === 'initialize') setInitAttempt((attempt) => attempt + 1);
    else if (retryMode === 'signup' && pendingSignupProfile) void handleComplete(pendingSignupProfile);
    else void retrySave();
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
        {showExplore ? (
          <button
            onClick={() => setShowExplore(false)}
            className="flex items-center gap-1.5 rounded-full border border-neutral-200 px-3 py-1.5 text-xs font-medium text-neutral-600 hover:border-indigo-400 hover:text-indigo-600"
          >
            <ArrowLeft className="size-3.5" /> Back to chat
          </button>
        ) : recs.length > 0 ? (
          <button
            onClick={() => setShowExplore(true)}
            className="flex items-center gap-1.5 rounded-full border border-neutral-200 px-3 py-1.5 text-xs font-medium text-neutral-600 hover:border-indigo-400 hover:text-indigo-600"
          >
            View recommendations
          </button>
        ) : null}
      </div>

      {sessionError && (
        <div role="status" className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <span>{sessionError}</span>
          <button
            onClick={retry}
            className="shrink-0 font-medium underline"
          >
            Retry
          </button>
        </div>
      )}

      <div className={showExplore ? 'hidden' : ''}>
        <ChatCounsellor
          profile={profile}
          setProfile={(nextProfile) => {
            profileRef.current = nextProfile;
            setProfile(nextProfile);
          }}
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
          onReset={() => {
            setRecs([]);
            setShowExplore(false);
          }}
          deferInitialRecommendations={showExplore}
        />
      </div>
      <div className={showExplore ? '' : 'hidden'}>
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
          compareIds={compareIds}
          onToggleCompare={(id) => setCompareIds((previous) =>
            previous.includes(id)
              ? previous.filter((compareId) => compareId !== id)
              : previous.length < 3 ? [...previous, id] : previous
          )}
          onClearCompare={() => setCompareIds([])}
          onStartSignup={() => handleComplete(profile)}
        />
      </div>

      {/* Guest badge */}
      <Card className="flex items-center gap-2 p-3 text-xs text-neutral-500">
        <Sparkles className="size-4 text-indigo-400" />
        You're exploring as a guest. Your progress is saved securely — create a free account to keep it permanently.
      </Card>
    </div>
  );
}

export { MessageSquare };
