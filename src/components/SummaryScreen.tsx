// ============================================================================
// ASK JUNO — Personalised Student Summary
// ============================================================================
// Generated after all journey steps are complete (before signup). Presents a
// clean, professional summary of the student's personal information, academic
// profile, admission preferences, recommended colleges, comparison and
// scholarships. All data is the actual collected data — nothing invented.
// ============================================================================
import {
  User,
  BookOpen,
  Compass,
  Scale,
  GraduationCap,
  MapPin,
  Wallet,
  ExternalLink,
  Sparkles,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import { Card, Badge, Button } from './ui';
import { SCHOLARSHIPS, LOANS, formatFees } from '../data';
import type { Recommendation, Scholarship, StudentProfile } from '../types';

function fmtINR(v: number | '') {
  if (v === '' || v == null) return '—';
  return `₹${Number(v).toLocaleString('en-IN')}`;
}

export function SummaryScreen({
  profile,
  recommendations,
  onSignup,
}: {
  profile: StudentProfile;
  recommendations: Recommendation[];
  onSignup: () => void;
}) {
  const recs = recommendations.slice(0, 6);
  const compare = recommendations.slice(0, 3);
  const scholarships: Scholarship[] = SCHOLARSHIPS.filter((s) =>
    profile.destination === 'Abroad' ? s.forAbroad : !s.forAbroad || profile.destination === 'Both'
  );

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {/* Header */}
      <div className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-600 to-indigo-500 p-6 text-white">
        <div className="flex items-center gap-2 text-indigo-100">
          <Sparkles className="size-4" />
          <span className="text-xs font-semibold uppercase tracking-wide">Your personalised admission report</span>
        </div>
        <h1 className="mt-2 text-xl font-semibold">Personalised Admission Summary</h1>
        <p className="mt-1 text-sm text-indigo-100">
          A complete overview of your profile, recommendations and scholarship opportunities — ready to save with a free account.
        </p>
      </div>

      {/* Personal information */}
      <Section icon={<User className="size-4" />} title="Personal Information">
        <Row label="Student name" value={profile.studentName || '—'} />
        <Row label="Email" value={profile.studentEmail || '—'} />
        {profile.phone && <Row label="Phone" value={profile.phone} />}
      </Section>

      {/* Academic profile */}
      <Section icon={<BookOpen className="size-4" />} title="Academic Profile">
        <Row label="Programme" value={profile.level || '—'} />
        <Row label="Course" value={profile.course || '—'} />
        <Row label="Examination" value={profile.examName || '—'} />
        <Row label="Marks / percentage" value={profile.marks ? `${profile.marks}%` : '—'} />
        <Row label="Passing year" value={profile.passingYear || '—'} />
        {profile.entranceScore !== '' && profile.entranceScore != null && <Row label="Entrance score" value={`${profile.entranceScore}%`} />}
      </Section>

      {/* Admission preferences */}
      <Section icon={<Compass className="size-4" />} title="Admission Preferences">
        <Row label="Destination" value={profile.destination || '—'} />
        <Row label="Location" value={profile.location || 'Open to suggestions'} />
        <Row label="Annual tuition budget" value={fmtINR(profile.budget)} />
        {profile.totalBudget !== '' && <Row label="Total education budget" value={fmtINR(profile.totalBudget)} />}
        <Row label="Accommodation" value={profile.accommodation || '—'} />
        {profile.hostelBudget !== '' && <Row label="Monthly accommodation budget" value={fmtINR(profile.hostelBudget)} />}
      </Section>

      {/* College recommendations */}
      <Section icon={<GraduationCap className="size-4" />} title={`College Recommendations (${recs.length})`}>
        {recs.length === 0 ? (
          <p className="text-sm text-neutral-500">No recommendations were generated for the current preferences.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {recs.map((r) => {
              const c = r.college;
              return (
                <div key={c.id} className="rounded-xl border border-neutral-200 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-medium text-neutral-800">{c.name}</h3>
                      <p className="flex items-center gap-1 text-xs text-neutral-500"><MapPin className="size-3" /> {c.city}, {c.country}</p>
                    </div>
                    <Badge tone={r.risk === 'Safe' ? 'emerald' : r.risk === 'Target' ? 'indigo' : 'amber'}>
                      {r.risk} · {r.score}
                    </Badge>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1 text-xs">
                    {c.courses.slice(0, 2).map((crs) => (
                      <span key={crs} className="rounded-md bg-neutral-100 px-2 py-0.5 text-neutral-600">{crs}</span>
                    ))}
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs text-neutral-500">
                    <span className="flex items-center gap-1"><Wallet className="size-3" /> {formatFees(c)}</span>
                    <a href={c.sourceUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1 font-medium text-indigo-600 hover:underline">
                      Official site <ExternalLink className="size-3" />
                    </a>
                  </div>
                  {r.reasons[0] && <p className="mt-1.5 text-[11px] text-neutral-500">✓ {r.reasons[0]}</p>}
                </div>
              );
            })}
          </div>
        )}
      </Section>

      {/* Comparison */}
      {compare.length > 0 && (
        <Section icon={<Scale className="size-4" />} title="College Comparison (up to 3)">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] border-collapse text-sm">
              <tbody>
                <CompareRow label="Location" colleges={compare} get={(c) => `${c.city}, ${c.country}`} />
                <CompareRow label="Fees / yr" colleges={compare} get={(c) => formatFees(c)} />
                <CompareRow label="Courses" colleges={compare} get={(c) => c.courses.join(', ') || '—'} />
                <CompareRow label="Admission" colleges={compare} get={(c) => c.admission} />
                <CompareRow label="Placement" colleges={compare} get={(c) => c.placementRate ? `${c.placementRate}%` : '—'} />
                <CompareRow label="Ranking" colleges={compare} get={(c) => c.ranking || '—'} />
                <CompareRow label="Accreditation" colleges={compare} get={(c) => c.accreditation || '—'} />
              </tbody>
            </table>
          </div>
        </Section>
      )}

      {/* Scholarships */}
      <Section icon={<GraduationCap className="size-4" />} title={`Scholarships (${scholarships.length})`}>
        <div className="grid gap-3 sm:grid-cols-2">
          {scholarships.map((s) => (
            <div key={s.id} className="rounded-xl border border-neutral-200 p-4">
              <div className="flex items-start justify-between">
                <h3 className="font-medium text-neutral-800">{s.name}</h3>
                {s.verified ? <Badge tone="emerald">Verified</Badge> : <Badge tone="neutral">{s.forAbroad ? 'Abroad' : 'India'}</Badge>}
              </div>
              <p className="mt-1 text-sm font-semibold text-indigo-600">{s.amount}</p>
              <p className="mt-1 text-xs leading-relaxed text-neutral-500">{s.eligibility}</p>
              <div className="mt-2 flex items-center justify-between">
                <span className="text-xs text-neutral-400">Due: {s.deadline}</span>
                <a href={s.link} target="_blank" rel="noreferrer" className="text-xs font-medium text-indigo-600 hover:underline">Apply</a>
              </div>
            </div>
          ))}
        </div>
      </Section>

      {/* Education loans */}
      <Section icon={<Wallet className="size-4" />} title="Education Loans">
        <div className="grid gap-3 sm:grid-cols-2">
          {LOANS.map((l) => (
            <div key={l.id} className="rounded-xl border border-neutral-200 p-4">
              <div className="flex items-start justify-between">
                <h3 className="font-medium text-neutral-800">{l.name}</h3>
                {l.verified ? <Badge tone="emerald">Verified</Badge> : <Badge tone="neutral">Lender</Badge>}
              </div>
              <p className="mt-0.5 text-xs text-neutral-500">{l.bank}</p>
              <p className="mt-1.5 text-sm font-semibold text-emerald-600">{l.amount}</p>
              <dl className="mt-1.5 space-y-0.5 text-xs text-neutral-600">
                <div className="flex justify-between gap-2"><dt className="text-neutral-400">Interest</dt><dd className="font-medium text-neutral-700">{l.interest}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-neutral-400">Tenure</dt><dd className="font-medium text-neutral-700">{l.tenure}</dd></div>
              </dl>
              <p className="mt-1.5 text-xs leading-relaxed text-neutral-500">{l.eligibility}</p>
              <a href={l.link} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline">
                Visit lender <ExternalLink className="size-3" />
              </a>
            </div>
          ))}
        </div>
      </Section>

      {/* Recommended next steps */}
      <Section icon={<ArrowRight className="size-4" />} title="Recommended Next Steps">
        <div className="space-y-2">
          {recs.length > 0 && (
            <NextStep title="Review your recommended colleges" desc="Compare fit scores, fees and placement details side by side." />
          )}
          {scholarships.length > 0 && (
            <NextStep title="Apply for scholarships you qualify for" desc="Check eligibility and deadlines, then apply via official links." />
          )}
          {LOANS.length > 0 && (
            <NextStep title="Explore education loan options" desc="Compare interest rates, tenure and eligibility to fund your studies." />
          )}
          <NextStep title="Track your applications" desc="Once you create an account, track every college you apply to." />
        </div>
      </Section>

      {/* Signup CTA */}
      <div className="rounded-2xl border border-indigo-200 bg-indigo-50 p-6 text-center">
        <div className="mx-auto mb-3 grid h-10 w-10 place-items-center rounded-full bg-indigo-600 text-white">
          <CheckCircle2 className="size-5" />
        </div>
        <h2 className="text-lg font-semibold text-neutral-800">Your personalised admission report is ready!</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-neutral-600">
          Create your free ASK JUNO account to save your recommendations, track your admission journey and access your student dashboard anytime.
        </p>
        <Button onClick={onSignup} className="mt-5">
          Create My Account <ArrowRight className="size-4" />
        </Button>
      </div>
    </div>
  );
}

function Section({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <Card>
      <div className="mb-3 flex items-center gap-2">
        <span className="grid h-7 w-7 place-items-center rounded-full bg-indigo-50 text-indigo-600">{icon}</span>
        <h2 className="text-sm font-semibold text-neutral-800">{title}</h2>
      </div>
      {children}
    </Card>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between border-b border-neutral-100 py-2 text-sm last:border-0">
      <span className="text-neutral-500">{label}</span>
      <span className="font-medium text-neutral-800">{value}</span>
    </div>
  );
}

function CompareRow({ label, colleges, get }: { label: string; colleges: Recommendation[]; get: (c: Recommendation['college']) => string }) {
  return (
    <tr className="border-b border-neutral-100">
      <td className="p-2.5 text-xs font-medium text-neutral-400" style={{ width: 100 }}>{label}</td>
      {colleges.map((r) => (
        <td key={r.college.id} className="p-2.5 text-xs text-neutral-700">{get(r.college)}</td>
      ))}
    </tr>
  );
}

function NextStep({ title, desc }: { title: string; desc: string }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-neutral-200 p-3">
      <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-indigo-50 text-xs font-semibold text-indigo-600">→</span>
      <div>
        <div className="text-sm font-medium text-neutral-800">{title}</div>
        <div className="text-xs text-neutral-500">{desc}</div>
      </div>
    </div>
  );
}
