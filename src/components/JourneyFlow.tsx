// ============================================================================
// ASK JUNO — Journey Flow overview screen
// ============================================================================
// A visual, connected step-by-step roadmap of the entire admission journey,
// shown at the very start. The student reviews the full path (from starting the
// journey through signup, guest-data migration and the dashboard) and clicks
// "Start Admission Journey" to begin the detail-asking chat.
// ============================================================================
import {
  Play,
  ListChecks,
  FileUp,
  Wallet,
  Home,
  Compass,
  GitCompare,
  GraduationCap,
  FileText,
  UserPlus,
  ArrowRightLeft,
  LayoutDashboard,
  Smile,
  CheckCircle2,
  type LucideIcon,
} from 'lucide-react';
import { Button } from './ui';

interface FlowStep {
  label: string;
  icon: LucideIcon;
  tone: string; // tailwind classes for the node
}

const STEPS: FlowStep[] = [
  { label: 'Start Admission Journey', icon: Play, tone: 'bg-indigo-600' },
  { label: 'Enter Student Preferences', icon: ListChecks, tone: 'bg-indigo-500' },
  { label: 'Upload Exam Scorecard', icon: FileUp, tone: 'bg-indigo-500' },
  { label: 'Set Tuition Budget', icon: Wallet, tone: 'bg-indigo-500' },
  { label: 'Select Accommodation', icon: Home, tone: 'bg-indigo-500' },
  { label: 'College Recommendations', icon: Compass, tone: 'bg-indigo-500' },
  { label: 'Compare 3 Colleges', icon: GitCompare, tone: 'bg-indigo-500' },
  { label: 'Scholarships & Loans', icon: GraduationCap, tone: 'bg-indigo-500' },
  { label: 'Personalised Summary', icon: FileText, tone: 'bg-indigo-500' },
  { label: 'Sign Up / Login', icon: UserPlus, tone: 'bg-emerald-600' },
  { label: 'Migrate Guest Data', icon: ArrowRightLeft, tone: 'bg-emerald-600' },
  { label: 'Student Dashboard', icon: LayoutDashboard, tone: 'bg-emerald-600' },
  { label: 'Welcome Back, Student!', icon: Smile, tone: 'bg-emerald-600' },
];

export function JourneyFlow({ onStart }: { onStart: () => void }) {
  return (
    <div className="mx-auto max-w-2xl px-5 py-8">
      {/* Brand + intro */}
      <div className="mb-8 text-center">
        <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-indigo-600 font-serif text-2xl text-white shadow-sm">
          J
        </div>
        <h1 className="font-serif text-2xl font-semibold text-neutral-800">ASK JUNO</h1>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-neutral-500">
          Here's your complete admission journey. Start below — you'll explore
          colleges as a guest and sign up only when you're ready.
        </p>
      </div>

      {/* Start button */}
      <div className="mb-8 flex justify-center">
        <Button onClick={onStart} className="gap-2 text-base">
          <Play className="size-4" /> Start Admission Journey
        </Button>
      </div>

      {/* Connected vertical flow */}
      <div className="relative">
        {/* Vertical connecting line */}
        <div className="absolute left-6 top-2 bottom-2 w-px bg-gradient-to-b from-indigo-200 via-indigo-200 to-emerald-200" />

        <ol className="space-y-1">
          {STEPS.map((step, i) => {
            const isFirst = i === 0;
            const isLast = i === STEPS.length - 1;
            return (
              <li key={step.label} className="relative flex items-start gap-4 pl-0">
                {/* Node */}
                <div
                  className={`relative z-10 grid h-12 w-12 shrink-0 place-items-center rounded-full text-white shadow-sm ${
                    isFirst ? 'ring-4 ring-indigo-100' : isLast ? 'ring-4 ring-emerald-100' : ''
                  } ${step.tone}`}
                >
                  {isFirst ? (
                    <Play className="size-5" />
                  ) : isLast ? (
                    <Smile className="size-5" />
                  ) : (
                    <step.icon className="size-5" />
                  )}
                </div>

                {/* Label */}
                <div className="flex flex-col justify-center pb-4 pt-3.5">
                  <span
                    className={`text-sm font-semibold ${
                      isFirst || isLast ? 'text-neutral-800' : 'text-neutral-700'
                    }`}
                  >
                    {step.label}
                  </span>
                  {isFirst && (
                    <span className="mt-0.5 text-xs text-indigo-500">Your journey begins here</span>
                  )}
                  {isLast && (
                    <span className="mt-0.5 text-xs text-emerald-500">Your personalised dashboard</span>
                  )}
                </div>

                {/* Done marker for the first step when starting */}
                {isFirst && (
                  <span className="absolute right-0 top-4 hidden">
                    <CheckCircle2 className="size-4 text-indigo-400" />
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </div>

      {/* Footer note */}
      <div className="mt-8 rounded-2xl border border-neutral-200 bg-white p-4 text-center text-xs text-neutral-500">
        <p className="flex items-center justify-center gap-1.5">
          <CheckCircle2 className="size-3.5 text-emerald-500" />
          No sign-up required to start. Your progress is saved securely.
        </p>
      </div>
    </div>
  );
}
