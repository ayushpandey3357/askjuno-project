// ============================================================================
// ASK JUNO — My Admission Journey
// ============================================================================
// Visual timeline of the student's admission journey: every step they've
// completed, the preferences captured, and the recommended next actions.

import { useEffect, useState, useCallback } from 'react';
import {
  MapPin,
  BookOpen,
  FileUp,
  Wallet,
  Home,
  GraduationCap,
  CheckCircle2,
  Circle,
  ArrowRight,
} from 'lucide-react';
import { data } from '../lib/store';
import { type PreferencesData, type StudentProfileData } from '../lib/api';
import { Card, LoadingState, EmptyState } from './ui';
import type { NavKey } from './Sidebar';
import type { StudentProfile } from '../types';

interface JourneyStep {
  key: string;
  label: string;
  icon: typeof MapPin;
  description: string;
  detail: (p: StudentProfile | PreferencesData) => string;
}

const STEPS: JourneyStep[] = [
  {
    key: 'destination',
    label: 'Study Destination',
    icon: MapPin,
    description: 'Where you want to study',
    detail: (p) =>
      (p as StudentProfile).destination || (p as PreferencesData).destination || 'Not set',
  },
  {
    key: 'location',
    label: 'Preferred Location',
    icon: MapPin,
    description: 'City, state, or region',
    detail: (p) => {
      const s = p as StudentProfile;
      return s.location || (p as PreferencesData).preferredCity || 'Not set';
    },
  },
  {
    key: 'programme',
    label: "Programme Level",
    icon: BookOpen,
    description: "Diploma, Bachelor's, Master's, etc.",
    detail: (p) =>
      (p as StudentProfile).level || (p as PreferencesData).programmeLevel || 'Not set',
  },
  {
    key: 'course',
    label: 'Course / Subject',
    icon: BookOpen,
    description: 'Engineering, Management, etc.',
    detail: (p) =>
      (p as StudentProfile).course || (p as PreferencesData).preferredCourse || 'Not set',
  },
  {
    key: 'scorecard',
    label: 'Academic Scorecard',
    icon: FileUp,
    description: 'Marks and entrance exam',
    detail: (p) => {
      const s = p as StudentProfile;
      if (s.marks) return `${s.marks}% · ${s.examName || 'Marks'}`;
      return 'Not provided';
    },
  },
  {
    key: 'budget',
    label: 'Tuition Budget',
    icon: Wallet,
    description: 'Annual tuition budget',
    detail: (p) => {
      const s = p as StudentProfile;
      if (s.budget) return `₹${Number(s.budget).toLocaleString('en-IN')} / year`;
      const b = (p as PreferencesData).annualTuitionBudget;
      return b ? `₹${Number(b).toLocaleString('en-IN')} / year` : 'Not set';
    },
  },
  {
    key: 'accommodation',
    label: 'Accommodation',
    icon: Home,
    description: "Where you'll stay",
    detail: (p) => (p as StudentProfile).accommodation || 'Not set',
  },
];

export function JourneyView({ onNavigate }: { onNavigate: (k: NavKey) => void }) {
  const [profile, setProfile] = useState<StudentProfileData | null>(null);
  const [prefs, setPrefs] = useState<PreferencesData | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await data.journey.get();
      setProfile(res.profile as StudentProfileData | null);
      setPrefs(res.preferences as PreferencesData | null);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <LoadingState label="Loading your journey…" />;

  const profileData = profile as StudentProfile | null;
  const prefsData = prefs as (PreferencesData & { destination?: string }) | null;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-neutral-800">My Admission Journey</h1>
        <p className="text-sm text-neutral-500">
          A timeline of everything you've shared and the steps still ahead.
        </p>
      </div>

      {!profile && !prefs ? (
        <EmptyState
          icon={<GraduationCap className="size-8" />}
          title="No journey yet"
          description="Start a conversation with Juno to build your admission profile."
          action={
            <button
              onClick={() => onNavigate('counsellor')}
              className="rounded-full bg-indigo-600 px-4 py-2 text-sm font-semibold text-white"
            >
              Start with Juno
            </button>
          }
        />
      ) : (
        <Card className="p-0 overflow-hidden">
          <ol className="relative">
            {STEPS.map((step, i) => {
              const detail =
                (profileData && step.detail(profileData)) ||
                (prefsData && step.detail(prefsData));
              const done = detail && detail !== 'Not set' && detail !== 'Not provided';
              const Icon = step.icon;
              const dotCls = done
                ? 'bg-emerald-50 text-emerald-600'
                : 'bg-neutral-100 text-neutral-400';
              const textCls = done ? 'text-neutral-800 font-medium' : 'text-neutral-400';
              return (
                <li key={step.key} className="flex gap-4 p-5">
                  <div className="flex flex-col items-center">
                    <div
                      className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${dotCls}`}
                    >
                      {done ? <CheckCircle2 className="size-5" /> : <Circle className="size-5" />}
                    </div>
                    {i < STEPS.length - 1 && (
                      <div className="my-1 w-px flex-1 bg-neutral-200" />
                    )}
                  </div>
                  <div className="flex-1 pt-1">
                    <div className="flex items-center gap-2">
                      <Icon className="size-4 text-indigo-500" />
                      <h3 className="text-sm font-semibold text-neutral-800">{step.label}</h3>
                    </div>
                    <p className="mt-0.5 text-xs text-neutral-400">{step.description}</p>
                    <p className={`mt-1 text-sm ${textCls}`}>
                      {detail || 'Not completed'}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </Card>
      )}

      {/* Recommended next steps */}
      {(profile || prefs) && (
        <Card>
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-neutral-700">
            <ArrowRight className="size-4 text-indigo-500" />
            Recommended next steps
          </h2>
          <div className="space-y-2">
            <button
              onClick={() => onNavigate('colleges')}
              className="flex w-full items-center justify-between rounded-lg border border-neutral-200 px-4 py-3 text-left text-sm hover:border-indigo-300"
            >
              <span>Review your recommended colleges</span>
              <ArrowRight className="size-4 text-neutral-400" />
            </button>
            <button
              onClick={() => onNavigate('scholarships')}
              className="flex w-full items-center justify-between rounded-lg border border-neutral-200 px-4 py-3 text-left text-sm hover:border-indigo-300"
            >
              <span>Explore scholarships you qualify for</span>
              <ArrowRight className="size-4 text-neutral-400" />
            </button>
            <button
              onClick={() => onNavigate('loans')}
              className="flex w-full items-center justify-between rounded-lg border border-neutral-200 px-4 py-3 text-left text-sm hover:border-indigo-300"
            >
              <span>Estimate an education loan</span>
              <ArrowRight className="size-4 text-neutral-400" />
            </button>
            <button
              onClick={() => onNavigate('applications')}
              className="flex w-full items-center justify-between rounded-lg border border-neutral-200 px-4 py-3 text-left text-sm hover:border-indigo-300"
            >
              <span>Track your applications</span>
              <ArrowRight className="size-4 text-neutral-400" />
            </button>
          </div>
        </Card>
      )}
    </div>
  );
}
