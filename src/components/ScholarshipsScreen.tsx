// ============================================================================
// ASK JUNO — Scholarships & Loans dashboard
// ============================================================================
import { useEffect, useState, useCallback, useMemo } from 'react';
import { Plus, ExternalLink, X, Filter, Wallet, Calculator } from 'lucide-react';
import { data } from '../lib/store';
import { type ScholarshipRecord, type ScholarshipTrack } from '../lib/api';
import { LOANS } from '../data';
import type { Loan } from '../types';
import { Card, EmptyState, LoadingState, Badge } from './ui';

const STATUSES = ['Interested', 'Applied', 'Under Review', 'Accepted', 'Rejected'];

export function ScholarshipsScreen() {
  const [list, setList] = useState<ScholarshipRecord[]>([]);
  const [tracked, setTracked] = useState<(ScholarshipTrack & { scholarship: ScholarshipRecord })[]>([]);
  const [destination, setDestination] = useState('');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);

  // EMI calculator state
  const [principal, setPrincipal] = useState(1000000);
  const [rate, setRate] = useState(9.5);
  const [tenure, setTenure] = useState(10);

  const load = useCallback(async () => {
    try {
      const [l, t] = await Promise.all([
        data.scholarships.list(destination ? { destination } : {}),
        data.scholarships.tracked(),
      ]);
      setList(l.scholarships);
      setTracked(t.tracked);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, [destination]);

  useEffect(() => { load(); }, [load]);

  const track = async (id: string) => {
    await data.scholarships.track(id);
    load();
  };
  const setStatus = async (id: string, status: string) => {
    await data.scholarships.updateStatus(id, status);
    load();
  };

  const filtered = list.filter((s) =>
    s.name.toLowerCase().includes(q.toLowerCase()) || s.eligibility.toLowerCase().includes(q.toLowerCase())
  );
  const trackedIds = new Set(tracked.map((t) => t.scholarship_id));

  // EMI = P × r × (1+r)^n / ((1+r)^n − 1)
  const emi = useMemo(() => {
    const r = rate / 100 / 12;
    const n = tenure * 12;
    if (r === 0) return principal / n;
    const factor = Math.pow(1 + r, n);
    return (principal * r * factor) / (factor - 1);
  }, [principal, rate, tenure]);

  if (loading) return <LoadingState label="Loading scholarships…" />;

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-neutral-800">Scholarships & Loans</h1>
        <p className="text-sm text-neutral-500">Explore opportunities and track the ones you apply to.</p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1.5 rounded-lg border border-neutral-200 px-3 py-2">
          <Filter className="size-4 text-neutral-400" />
          <select value={destination} onChange={(e) => setDestination(e.target.value)} className="bg-transparent text-sm outline-none">
            <option value="">All destinations</option>
            <option value="India">India</option>
            <option value="Abroad">Abroad</option>
          </select>
        </div>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search scholarships…"
          className="flex-1 rounded-lg border border-neutral-200 px-3 py-2 text-sm outline-none focus:border-indigo-400" />
      </div>

      {/* Tracked */}
      {tracked.length > 0 && (
        <Card>
          <h2 className="mb-3 text-sm font-semibold text-neutral-700">Your tracked scholarships</h2>
          <div className="space-y-3">
            {tracked.map((t) => (
              <div key={t.id} className="flex flex-col gap-2 rounded-xl border border-neutral-100 p-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="font-medium text-neutral-800">{t.scholarship.name}</div>
                  <div className="text-xs text-neutral-500">{t.scholarship.amount} · due {t.scholarship.deadline}</div>
                </div>
                <select value={t.applicationStatus} onChange={(e) => setStatus(t.id, e.target.value)}
                  className="rounded-lg border border-neutral-200 px-2 py-1 text-xs outline-none focus:border-indigo-400">
                  {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Available */}
      <Card>
        <h2 className="mb-3 text-sm font-semibold text-neutral-700">Available scholarships</h2>
        {filtered.length === 0 ? (
          <EmptyState icon={<Filter className="size-8" />} title="No scholarships found" description="Try a different search or destination filter." />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {filtered.map((s) => {
              const isTracked = trackedIds.has(s.id);
              const t = tracked.find((x) => x.scholarship_id === s.id);
              return (
                <div key={s.id} className="rounded-xl border border-neutral-200 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-medium text-neutral-800">{s.name}</h3>
                      <p className="mt-0.5 text-xs text-neutral-500">{s.amount}</p>
                    </div>
                    {isTracked ? <Badge tone="emerald">Tracking</Badge> : <Badge tone="neutral">{s.forAbroad ? 'Abroad' : 'India'}</Badge>}
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-neutral-500">{s.eligibility}</p>
                  <div className="mt-3 flex items-center justify-between border-t border-neutral-100 pt-3">
                    <span className="text-xs text-neutral-400">Deadline: {s.deadline}</span>
                    <div className="flex gap-2">
                      <a href={s.applicationUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline">
                        Apply <ExternalLink className="size-3" />
                      </a>
                      {isTracked && t ? (
                        <button onClick={async () => { await data.scholarships.updateStatus(t.id, 'Rejected'); /* removal via re-track */ }} className="flex items-center gap-1 text-xs font-medium text-neutral-500 hover:text-rose-600">
                          <X className="size-3.5" /> Stop
                        </button>
                      ) : (
                        <button onClick={() => track(s.id)} className="flex items-center gap-1 rounded-full bg-indigo-600 px-3 py-1 text-xs font-medium text-white hover:bg-indigo-700">
                          <Plus className="size-3.5" /> Track
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Education loans */}
      <Card>
        <div className="mb-3 flex items-center gap-2">
          <Wallet className="size-4 text-emerald-600" />
          <h2 className="text-sm font-semibold text-neutral-700">Education loans</h2>
        </div>
        <p className="mb-3 text-xs text-neutral-500">
          Real education-loan options from Indian and international lenders. Ask Juno does not issue loans directly —
          apply through the lender's official website.
        </p>
        {/* EMI calculator */}
        <div className="mb-4 rounded-xl border border-emerald-100 bg-emerald-50/40 p-4">
          <div className="mb-3 flex items-center gap-2">
            <Calculator className="size-4 text-emerald-600" />
            <h3 className="text-sm font-semibold text-neutral-700">EMI Calculator</h3>
          </div>
          <div className="grid gap-4 md:grid-cols-[1fr_auto]">
            <div className="space-y-2">
              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-neutral-500">Loan amount</span>
                  <span className="font-semibold text-emerald-700">₹{principal.toLocaleString('en-IN')}</span>
                </div>
                <input type="range" min={50000} max={10000000} step={50000} value={principal}
                  onChange={(e) => setPrincipal(Number(e.target.value))} className="w-full accent-emerald-600" />
              </div>
              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-neutral-500">Interest rate</span>
                  <span className="font-semibold text-emerald-700">{rate.toFixed(2)}%</span>
                </div>
                <input type="range" min={7} max={15} step={0.05} value={rate}
                  onChange={(e) => setRate(Number(e.target.value))} className="w-full accent-emerald-600" />
              </div>
              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-neutral-500">Tenure</span>
                  <span className="font-semibold text-emerald-700">{tenure} yrs</span>
                </div>
                <input type="range" min={1} max={20} step={1} value={tenure}
                  onChange={(e) => setTenure(Number(e.target.value))} className="w-full accent-emerald-600" />
              </div>
            </div>
            <div className="flex flex-col items-center justify-center rounded-lg bg-white px-4 py-3 text-center">
              <div className="text-xs text-neutral-500">Monthly EMI</div>
              <div className="font-serif text-2xl font-semibold text-emerald-700">
                ₹{Math.round(emi).toLocaleString('en-IN')}
              </div>
              <div className="mt-1 text-[10px] text-neutral-400">
                Total: ₹{Math.round(emi * tenure * 12).toLocaleString('en-IN')}
              </div>
            </div>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {LOANS.map((l: Loan) => (
            <div key={l.id} className="rounded-xl border border-neutral-200 p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-medium text-neutral-800">{l.name}</h3>
                  <p className="mt-0.5 text-xs text-neutral-500">{l.bank}</p>
                </div>
                {l.verified ? <Badge tone="emerald">Verified</Badge> : <Badge tone="neutral">Lender</Badge>}
              </div>
              <dl className="mt-2 space-y-1 text-xs text-neutral-600">
                <div className="flex justify-between gap-2"><dt className="text-neutral-400">Amount</dt><dd className="font-medium text-neutral-700">{l.amount}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-neutral-400">Interest</dt><dd className="font-medium text-neutral-700">{l.interest}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-neutral-400">Tenure</dt><dd className="font-medium text-neutral-700">{l.tenure}</dd></div>
              </dl>
              <p className="mt-2 text-xs leading-relaxed text-neutral-500">{l.eligibility}</p>
              <div className="mt-3 border-t border-neutral-100 pt-3">
                <a href={l.link} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline">
                  Visit lender <ExternalLink className="size-3" />
                </a>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
