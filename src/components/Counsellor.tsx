// ============================================================================
// ASK JUNO — Counsellor wrapper
// ============================================================================
// Bridges the self-contained ChatCounsellor chat to the persistent backend.
// Loads saved preferences/profile from the database on mount, shows a
// "Welcome back" resume prompt when prior progress exists, and persists every
// completed step back to the database so the journey survives logout.
// ============================================================================
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, RotateCcw, Sparkles } from 'lucide-react';
import { ChatCounsellor } from './ChatCounsellor';
import { data } from '../lib/store';
import { type StudentProfileData, type PreferencesData } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Card, Button } from './ui';
import type { StudentProfile } from '../types';
import type { NavKey } from './Sidebar';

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

// Map backend records → frontend StudentProfile (the chat's working shape).
function toProfile(p: StudentProfileData | StudentProfile | null, pre: PreferencesData | null, userName: string): StudentProfile {
  const base = emptyProfile();
  if (pre) {
    base.destination = (pre.destination || '') as StudentProfile['destination'];
    base.location = pre.preferredCity || pre.preferredState || pre.preferredCountry || '';
    base.level = (pre.programmeLevel || '') as StudentProfile['level'];
    base.course = (pre.preferredCourse || '') as StudentProfile['course'];
    base.budget = pre.annualTuitionBudget != null ? pre.annualTuitionBudget : '';
    base.totalBudget = pre.totalBudget != null ? pre.totalBudget : '';
    base.hostelBudget = pre.accommodationBudget != null ? pre.accommodationBudget : '';
    base.accommodation = (pre.accommodationType || '') as StudentProfile['accommodation'];
    if (pre.services) base.services = pre.services.split(',').filter(Boolean);
    base.needsScholarship = pre.needsScholarship;
  }
  if (p) {
    base.marks = p.marks != null ? p.marks : '';
    base.examName = p.examinationName || '';
    base.passingYear = p.passingYear || '';
    base.entranceScore = p.entranceScore != null ? p.entranceScore : '';
    base.marksUploaded = true;
  }
  base.studentName = userName;
  return base;
}

// Persist the chat profile → backend (profile + preferences).
async function persistProfile(profile: StudentProfile) {
  try {
    await data.profile.update({
      phone: null,
      highestQualification: '',
      examinationName: profile.examName || null,
      marks: profile.marks ? Number(profile.marks) : null,
      passingYear: profile.passingYear || null,
      entranceExam: '',
      entranceScore: profile.entranceScore ? Number(profile.entranceScore) : null,
    });
    await data.profile.updatePreferences({
      destination: profile.destination || null,
      preferredCountry: '',
      preferredState: '',
      preferredCity: profile.location || null,
      programmeLevel: profile.level || null,
      preferredCourse: profile.course || null,
      annualTuitionBudget: profile.budget ? Number(profile.budget) : null,
      totalBudget: profile.totalBudget ? Number(profile.totalBudget) : null,
      accommodationType: profile.accommodation || null,
      accommodationBudget: profile.hostelBudget ? Number(profile.hostelBudget) : null,
      services: profile.services.length ? profile.services.join(',') : null,
      needsScholarship: profile.needsScholarship,
    });
  } catch {
    /* persist in background; don't block the chat */
  }
}

// Compute the journey's completed-steps string from the profile.
function completedStepsFor(profile: StudentProfile): string {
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

// The chat's internal step labels → backend step keys.
function nextStepKey(profile: StudentProfile): string {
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

export function Counsellor({ onNavigate }: { onNavigate: (k: NavKey) => void }) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<StudentProfile>(emptyProfile());
  const [saved, setSaved] = useState<Set<string>>(new Set());
  const [hasPrior, setHasPrior] = useState(false);
  const [resumeMode, setResumeMode] = useState(false);
  const persistTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Load saved journey on mount.
  useEffect(() => {
    let cancelled = false;
    data.journey.get().then((res) => {
      if (cancelled) return;
      const loaded = toProfile(res.profile, res.preferences as PreferencesData | null, user?.fullName || '');
      const hasProgress = !!(
        res.progress &&
        (res.progress.completedSteps || '').split(',').filter(Boolean).length > 0
      );
      if (hasProgress || hasAnyAnswer(loaded)) {
        setHasPrior(true);
        setProfile(loaded);
      }
      setLoading(false);
    }).catch(() => { setLoading(false); });
    return () => { cancelled = true; };
  }, [user]);

  // Debounced persistence: whenever the profile changes, save to the backend.
  useEffect(() => {
    if (!user) return;
    if (persistTimer.current) clearTimeout(persistTimer.current);
    persistTimer.current = setTimeout(() => {
      persistProfile(profile);
      const steps = completedStepsFor(profile);
      data.journey.save({ currentStep: nextStepKey(profile), completedSteps: steps, journeyStatus: 'in_progress' }).catch(() => {});
    }, 600);
    return () => { if (persistTimer.current) clearTimeout(persistTimer.current); };
  }, [profile, user]);

  if (loading) {
    return <div className="mx-auto max-w-3xl"><div className="py-10 text-center text-sm text-neutral-400">Loading your journey…</div></div>;
  }

  // "Welcome back" resume prompt when prior progress exists.
  if (hasPrior && !resumeMode) {
    const steps = (profile.destination ? 1 : 0) + (profile.location ? 1 : 0) + (profile.level ? 1 : 0) +
      (profile.course ? 1 : 0) + (profile.marks ? 1 : 0) + (profile.budget ? 1 : 0) +
      (profile.accommodation ? 1 : 0) + (profile.services.length ? 1 : 0);
    return (
      <div className="mx-auto max-w-xl">
        <Card className="p-8 text-center">
          <div className="mx-auto mb-5 grid h-14 w-14 place-items-center rounded-full bg-indigo-50 text-indigo-600">
            <Sparkles className="size-7" />
          </div>
          <h1 className="text-xl font-semibold text-neutral-800">Welcome back!</h1>
          <p className="mt-2 text-sm text-neutral-500">
            Your admission preferences are saved. We've saved {steps} of your journey steps — pick up where you left off or update your details.
          </p>
          <div className="mt-6 flex flex-col gap-3">
            <Button onClick={() => setResumeMode(true)}>
              Continue my journey <ArrowRight className="size-4" />
            </Button>
            <Button variant="secondary" onClick={() => onNavigate('profile')}>
              <RotateCcw className="size-4" /> Update my preferences
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <ChatCounsellor
        profile={profile}
        setProfile={setProfile}
        saved={saved}
        setSaved={setSaved}
        onOpenDetails={() => onNavigate('colleges')}
        onOpenCompare={() => onNavigate('compare')}
        onOpenScholarships={() => onNavigate('scholarships')}
      />
    </div>
  );
}

function hasAnyAnswer(p: StudentProfile): boolean {
  return !!(p.destination || p.location || p.level || p.course || p.budget || p.accommodation || p.marks || p.services.length);
}
