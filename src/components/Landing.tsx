// ============================================================================
// ASK JUNO — Landing page
// ============================================================================

import {
  ArrowRight,
  Sparkles,
  Bot,
  ShieldCheck,
  GraduationCap,
  MapPin,
} from 'lucide-react';
import { Button } from './ui';

export function Landing({ onStart }: { onStart: () => void }) {
  return (
    <main className="mx-auto w-full max-w-3xl px-5 py-10">
      {/* Hero */}
      <section className="flex flex-col items-center text-center">
        <div className="grid h-16 w-16 place-items-center rounded-full bg-indigo-600 font-serif text-3xl text-white">
          J
        </div>
        <h1 className="mt-6 font-serif text-4xl font-semibold leading-tight">
          Ask Juno
        </h1>
        <p className="mx-auto mt-3 max-w-md text-[15px] leading-relaxed text-neutral-600">
          Your AI admission counsellor. Discover suitable colleges in India and
          abroad based on your profile, course, location and budget — in a
          3-minute conversation. No forms. No sign-up.
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <Button onClick={onStart} className="gap-2">
            <Sparkles className="size-4" />
            Start chatting <ArrowRight className="size-4" />
          </Button>
          <Button variant="secondary" onClick={onStart}>Explore with Juno</Button>
        </div>
      </section>

      {/* Quick search bar (decorative, jumps into chat) */}
      <section className="mt-10">
        <div className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex flex-1 items-center gap-2 rounded-xl bg-neutral-50 px-4 py-2.5">
              <MapPin className="size-4 text-neutral-400" />
              <span className="text-sm text-neutral-500">
                Where do you want to study?
              </span>
            </div>
            <Button onClick={onStart} className="shrink-0">
              Search
            </Button>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="mt-12">
        <h2 className="text-center font-serif text-2xl font-semibold">
          How it works
        </h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <StepCard
            n={1}
            icon={<Bot className="size-5 text-indigo-600" />}
            title="Chat with Juno"
            desc="Answer a few questions about your destination, course and budget."
          />
          <StepCard
            n={2}
            icon={<GraduationCap className="size-5 text-indigo-600" />}
            title="Get recommendations"
            desc="Juno matches verified colleges and ranks them by fit."
          />
          <StepCard
            n={3}
            icon={<ShieldCheck className="size-5 text-indigo-600" />}
            title="Compare & apply"
            desc="Compare colleges, find scholarships and get guidance."
          />
        </div>
      </section>

      {/* Key benefits */}
      <section className="mt-12">
        <h2 className="text-center font-serif text-2xl font-semibold">
          Why Ask Juno
        </h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <Benefit
            title="Verified college data"
            desc="Colleges come from real data sources — never invented fees, rankings or cutoffs."
          />
          <Benefit
            title="Transparent recommendations"
            desc="Every recommendation is scored and explained, with clear ambitious, target and safe options."
          />
          <Benefit
            title="Scorecard-aware"
            desc="Upload your marks and Juno refines options using previous-year cutoffs."
          />
          <Benefit
            title="Scholarships & loans"
            desc="Discover relevant funding with eligibility, deadlines and official links."
          />
        </div>
      </section>

      {/* Trust & transparency */}
      <section className="mt-12 rounded-2xl border border-neutral-200 bg-neutral-50 p-6">
        <h2 className="font-serif text-lg font-semibold">Trust & transparency</h2>
        <p className="mt-2 text-sm leading-relaxed text-neutral-600">
          Ask Juno uses actual college data rather than inventing fees, rankings,
          cutoffs or admission requirements. Recommendations are estimates based
          on your stated preferences — they are not admission guarantees. Each
          college shows its data source and last-updated timestamp so you can
          always verify.
        </p>
      </section>

      {/* CTA */}
      <section className="mt-12 flex flex-col items-center text-center">
        <h2 className="font-serif text-2xl font-semibold">
          Ready to find your fit?
        </h2>
        <Button onClick={onStart} className="mt-5">
          Start your journey <ArrowRight className="size-4" />
        </Button>
      </section>
    </main>
  );
}

function StepCard({
  n,
  icon,
  title,
  desc,
}: {
  n: number;
  icon: React.ReactNode;
  title: string;
  desc: string;
}) {
  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-5">
      <div className="flex items-center gap-3">
        <span className="grid h-8 w-8 place-items-center rounded-full bg-indigo-50 text-sm font-semibold text-indigo-600">
          {n}
        </span>
        {icon}
      </div>
      <h3 className="mt-3 font-semibold">{title}</h3>
      <p className="mt-1 text-sm text-neutral-500">{desc}</p>
    </div>
  );
}

function Benefit({ title, desc }: { title: string; desc: string }) {
  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-5">
      <h3 className="font-semibold">{title}</h3>
      <p className="mt-1 text-sm text-neutral-500">{desc}</p>
    </div>
  );
}
