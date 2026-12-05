// ============================================================================
// ASK JUNO — student dashboard (Overview)
// ============================================================================
// All data comes from the database via the API — no dummy data. Shows welcome,
// profile completion, live statistics, journey progress, recommended colleges
// and recent activity.
// ============================================================================
import { useEffect, useState, useCallback } from 'react';
import {
  TrendingUp,
  Bookmark,
  GraduationCap,
  ClipboardList,
  ArrowRight,
  Compass,
  ChevronRight,
  CheckCircle2,
  Circle,
  Clock,
} from 'lucide-react';
import { data } from '../lib/store';
import { type Recommendation, type PreferencesData } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Card, EmptyState, LoadingState, Badge } from './ui';
import type { NavKey } from './Sidebar';

const JOURNEY_STEPS: { key: string; label: string }[] = [
  { key: 'destination', label: 'Destination' },
  { key: 'location', label: 'Location' },
  { key: 'programme', label: 'Programme' },
  { key: 'course', label: 'Course' },
  { key: 'scorecard', label: 'Scorecard' },
  { key: 'budget', label: 'Budget' },
  { key: 'accommodation', label: 'Accommodation' },
  { key: 'services', label: 'Services' },
  { key: 'colleges', label: 'Colleges' },
  { key: 'scholarships', label: 'Scholarships' },
];

export function Dashboard({ onNavigate }: { onNavigate: (k: NavKey) => void }) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState<{ currentStep: string; completedSteps: string } | null>(null);
  const [prefs, setPrefs] = useState<PreferencesData | null>(null);
  const [recs, setRecs] = useState<(Recommendation & { saved: boolean })[]>([]);
  const [savedCount, setSavedCount] = useState(0);
  const [appCount, setAppCount] = useState(0);
  const [schCount, setSchCount] = useState(0);

  const load = useCallback(async () => {
    try {
      const [journey, savedRes, appsRes, schRes, recRes] = await Promise.all([
        data.journey.get(),
        data.colleges.saved(),
        data.applications.list(),
        data.scholarships.tracked(),
        data.colleges.recommendations(),
      ]);
      setProgress(journey.progress);
      setPrefs(journey.preferences as PreferencesData | null);
      setRecs(recRes.recommendations);
      setSavedCount(savedRes.saved.length);
      setAppCount(appsRes.applications.filter((a) => !['Accepted', 'Rejected'].includes(a.status)).length);
      setSchCount(schRes.tracked.length);
    } catch {
      /* error state */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const completed = new Set((progress?.completedSteps || '').split(',').filter(Boolean));
  const totalSteps = JOURNEY_STEPS.length;
  const completion = Math.round((completed.size / totalSteps) * 100);

  const stats = [
    { label: 'Recommended colleges', value: recs.length, icon: TrendingUp, tone: 'indigo' },
    { label: 'Saved colleges', value: savedCount, icon: Bookmark, tone: 'emerald' },
    { label: 'Scholarships tracked', value: schCount, icon: GraduationCap, tone: 'amber' },
    { label: 'Applications in progress', value: appCount, icon: ClipboardList, tone: 'rose' },
  ];

  const firstName = user?.fullName?.split(' ')[0] || 'there';

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl">
        <LoadingState label="Loading your dashboard…" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Welcome */}
      <div className="rounded-2xl border border-neutral-200 bg-gradient-to-br from-white to-neutral-50 p-6">
        <h1 className="text-xl font-semibold text-neutral-800">Welcome back, {firstName} 👋</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Your admission profile is saved and ready. Here's your snapshot.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button
            onClick={() => onNavigate('counsellor')}
            className="rounded-full bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
          >
            Continue my journey
          </button>
          <button
            onClick={() => onNavigate('profile')}
            className="rounded-full border border-neutral-300 bg-white px-5 py-2.5 text-sm font-semibold text-neutral-700 hover:border-indigo-400 hover:text-indigo-600"
          >
            Update my preferences
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label} className="p-4">
            <div className="flex items-center justify-between">
              <s.icon className="size-5 text-neutral-400" />
            </div>
            <div className="mt-3 text-2xl font-semibold text-neutral-800">{s.value}</div>
            <div className="text-xs text-neutral-500">{s.label}</div>
          </Card>
        ))}
      </div>

      {/* Journey + Preferences */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-semibold text-neutral-800">My Admission Journey</h2>
            <Badge tone={completion >= 100 ? 'emerald' : 'indigo'}>{completion}% complete</Badge>
          </div>
          <div className="mb-4 h-2 w-full overflow-hidden rounded-full bg-neutral-100">
            <div className="h-full rounded-full bg-indigo-500 transition-all" style={{ width: `${completion}%` }} />
          </div>
          <div className="space-y-1.5">
            {JOURNEY_STEPS.map((step) => {
              const done = completed.has(step.key);
              const isCurrent = progress?.currentStep === step.key;
              return (
                <div key={step.key} className="flex items-center gap-2.5 text-sm">
                  {done ? (
                    <CheckCircle2 className="size-4 text-emerald-500" />
                  ) : (
                    <Circle className="size-4 text-neutral-300" />
                  )}
                  <span className={done ? 'text-neutral-700' : 'text-neutral-400'}>{step.label}</span>
                  {isCurrent && <Badge tone="indigo">Current</Badge>}
                </div>
              );
            })}
          </div>
          <button
            onClick={() => onNavigate('counsellor')}
            className="mt-4 flex items-center gap-1 text-sm font-medium text-indigo-600 hover:underline"
          >
            Continue journey <ArrowRight className="size-3.5" />
          </button>
        </Card>

        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-semibold text-neutral-800">Preferences</h2>
            <button onClick={() => onNavigate('profile')} className="text-xs font-medium text-indigo-600 hover:underline">Edit</button>
          </div>
          {prefs ? (
            <div className="space-y-2 text-sm">
              <PrefRow label="Destination" value={prefs.destination || 'Not set'} />
              <PrefRow label="Location" value={prefs.preferredCity || prefs.preferredState || 'Not set'} />
              <PrefRow label="Programme" value={prefs.programmeLevel || 'Not set'} />
              <PrefRow label="Course" value={prefs.preferredCourse || 'Not set'} />
              <PrefRow label="Tuition budget" value={prefs.annualTuitionBudget ? `₹${Number(prefs.annualTuitionBudget).toLocaleString('en-IN')}` : 'Not set'} />
              <PrefRow label="Accommodation" value={prefs.accommodationType || 'Not set'} />
              {prefs.services ? <PrefRow label="Services" value={prefs.services.split(',').filter(Boolean).join(', ') || 'Not set'} /> : null}
            </div>
          ) : (
            <p className="text-sm text-neutral-500">No preferences saved yet.</p>
          )}
        </Card>
      </div>

      {/* Recommended colleges */}
      <Card>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-semibold text-neutral-800">Recommended Colleges</h2>
          <button onClick={() => onNavigate('colleges')} className="flex items-center gap-1 text-sm font-medium text-indigo-600 hover:underline">
            View all <ChevronRight className="size-4" />
          </button>
        </div>
        {recs.length === 0 ? (
          <EmptyState
            icon={<Compass className="size-8" />}
            title="No recommendations yet"
            description="Complete your admission journey to get personalised college recommendations."
            action={<button onClick={() => onNavigate('counsellor')} className="rounded-full bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">Start journey</button>}
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {recs.slice(0, 4).map((r) => (
              <RecCard key={r.college.id} rec={r} onNavigate={onNavigate} />
            ))}
          </div>
        )}
      </Card>

      {/* Recent activity */}
      <Card>
        <h2 className="mb-4 font-semibold text-neutral-800">Recent Activity</h2>
        <div className="space-y-2">
          {recentActivity(savedCount, recs.length, schCount, appCount).map((a, i) => (
            <div key={i} className="flex items-center gap-3 rounded-lg bg-neutral-50 px-3 py-2 text-sm">
              <Clock className="size-4 text-neutral-400" />
              <span className="text-neutral-600">{a}</span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

function PrefRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between border-b border-neutral-100 py-2">
      <span className="text-neutral-500">{label}</span>
      <span className="font-medium text-neutral-800">{value}</span>
    </div>
  );
}

function RecCard({ rec }: { rec: Recommendation & { saved: boolean }; onNavigate?: (k: NavKey) => void }) {
  const c = rec.college;
  return (
    <div className="rounded-xl border border-neutral-200 p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-medium text-neutral-800">{c.name}</h3>
          <p className="text-xs text-neutral-500">{c.city}, {c.country}</p>
        </div>
        <Badge tone={rec.risk === 'Safe' ? 'emerald' : rec.risk === 'Target' ? 'indigo' : 'amber'}>{rec.score}/100</Badge>
      </div>
      <div className="mt-2 flex flex-wrap gap-1 text-xs">
        {c.courses.slice(0, 2).map((course) => (
          <span key={course} className="rounded-md bg-neutral-100 px-2 py-0.5 text-neutral-600">{course}</span>
        ))}
      </div>
      <p className="mt-2 text-xs text-neutral-400">{c.type} · {c.annualFees.toLocaleString('en-IN')} {c.currency}/yr</p>
    </div>
  );
}

function recentActivity(saved: number, recs: number, sch: number, apps: number): string[] {
  const out: string[] = [];
  if (recs > 0) out.push(`Generated ${recs} college recommendations based on your profile.`);
  if (saved > 0) out.push(`Saved ${saved} colleges to your collection.`);
  if (sch > 0) out.push(`Tracking ${sch} scholarships in your dashboard.`);
  if (apps > 0) out.push(`${apps} applications currently in progress.`);
  if (out.length === 0) out.push('Start the AI counsellor to build your admission profile.');
  return out;
}
