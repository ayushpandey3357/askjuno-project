// ============================================================================
// ASK JUNO — College Comparison (up to 3)
// ============================================================================
import { useEffect, useState, useCallback } from 'react';
import { X, ExternalLink, GitCompare, GraduationCap, Wallet, Building2 } from 'lucide-react';
import { data } from '../lib/store';
import { type College } from '../lib/api';
import { Card, EmptyState, LoadingState } from './ui';
import { SCHOLARSHIPS } from '../data';
import type { NavKey } from './Sidebar';

export function Compare({ onNavigate }: { onNavigate: (k: NavKey) => void }) {
  const [ids, setIds] = useState<string[]>([]);
  const [colleges, setColleges] = useState<College[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async (collegeIds: string[]) => {
    if (!collegeIds.length) {
      setColleges([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await data.colleges.compare(collegeIds);
      setColleges(res.colleges);
    } catch {
      setColleges([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const saved = JSON.parse(localStorage.getItem('askjuno_compare') || '[]');
    setIds(saved);
    if (saved.length) load(saved);
  }, [load]);

  const toggle = (id: string) => {
    const next = ids.includes(id) ? ids.filter((x) => x !== id) : ids.length < 3 ? [...ids, id] : ids;
    setIds(next);
    localStorage.setItem('askjuno_compare', JSON.stringify(next));
    load(next);
  };

  if (loading) return <LoadingState label="Loading comparison…" />;

  if (colleges.length === 0) {
    return (
      <EmptyState icon={<GitCompare className="size-8" />} title="No colleges to compare"
        description="Add up to 3 colleges from your recommendations to compare them side by side."
        action={<button onClick={() => onNavigate('colleges')} className="rounded-full bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">Browse colleges</button>} />
    );
  }

  // Rows to compare. Each row knows how to render a cell and whether a value
  // is "best" across the selected colleges (for difference highlighting).
  const rows: { label: string; get: (c: College) => string | number; best?: (vals: (string | number)[]) => Set<number> }[] = [
    { label: 'Location', get: (c) => `${c.city}, ${c.country}` },
    { label: 'Type', get: (c) => c.type },
    {
      label: 'Annual fees', get: (c) => c.annualFees,
      // lowest fee is best
      best: (vals) => { const min = Math.min(...vals.map(Number)); return new Set(vals.map((v, i) => (Number(v) === min ? i : -1)).filter((i) => i >= 0)); },
    },
    { label: 'Hostel fees', get: (c) => c.hostel },
    { label: 'Infrastructure', get: (c) => c.facilities.join(', ') },
    { label: 'Courses', get: (c) => c.courses.join(', ') },
    { label: 'Admission', get: (c) => c.admission },
    { label: 'Placement', get: (c) => c.placements },
    {
      label: 'Placement rate', get: (c) => (c.placementRate ? `${c.placementRate}%` : '—'),
      best: (vals) => {
        const nums = vals.map((v) => parseInt(String(v).replace('%', ''), 10) || 0);
        const max = Math.max(...nums);
        return new Set(vals.map((_, i) => (nums[i] === max ? i : -1)).filter((i) => i >= 0));
      },
    },
    { label: 'Accreditation', get: (c) => c.accreditation },
    {
      label: 'Scholarships',
      get: (c) => {
        const relevant = SCHOLARSHIPS.filter(
          (s) =>
            (c.country === 'India' && !s.forAbroad) ||
            (c.country !== 'India' && s.forAbroad)
        );
        return relevant.length ? `${relevant.length} available` : 'None listed';
      },
    },
  ];

  // Compute aggregate stats
  const feeNums = colleges.map((c) => c.annualFees);
  const avgPackage = Math.round(feeNums.reduce((a, b) => a + b, 0) / feeNums.length);
  const highestPackage = Math.max(...feeNums);
  const highestIdx = feeNums.indexOf(highestPackage);
  const lowestPackage = Math.min(...feeNums);
  const lowestIdx = feeNums.indexOf(lowestPackage);

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-neutral-800">College Comparison</h1>
          <p className="text-sm text-neutral-500">Compare up to 3 colleges side by side — best values are highlighted.</p>
        </div>
        <span className="text-xs text-neutral-400">{ids.length}/3 selected</span>
      </div>

      {/* Add from catalog */}
      <AddBar onToggle={toggle} selected={ids} />

      <Card className="overflow-x-auto p-0">
        <table className="w-full min-w-[640px] border-collapse">
          <thead>
            <tr className="border-b border-neutral-200">
              <th className="p-4 text-left text-xs font-semibold uppercase text-neutral-400">Field</th>
              {colleges.map((c) => (
                <th key={c.id} className="p-4 text-left">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-semibold text-neutral-800">{c.name}</span>
                    <button onClick={() => toggle(c.id)} className="text-neutral-400 hover:text-rose-600"><X className="size-4" /></button>
                  </div>
                  <a href={c.sourceUrl} target="_blank" rel="noreferrer" className="text-xs text-indigo-500">View site <ExternalLink className="inline size-3" /></a>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              // Compute the set of "best" cells for this row if the row defines a best.
              const vals = colleges.map((c) => r.get(c));
              const bestIdx = r.best ? r.best(vals) : new Set<number>();
              // Detect whether the values actually differ (so we can highlight the row).
              const differs = new Set(vals.map((v) => String(v))).size > 1;
              return (
                <tr key={r.label} className={`border-b border-neutral-100 ${differs ? 'bg-amber-50/40' : ''}`}>
                  <td className="p-4 text-sm font-medium text-neutral-500">{r.label}</td>
                  {colleges.map((c, i) => (
                    <td
                      key={c.id}
                      className={`p-4 text-sm ${bestIdx.has(i) ? 'font-semibold text-emerald-700 bg-emerald-50/60 rounded' : 'text-neutral-700'}`}
                    >
                      {r.get(c)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>

      {/* Package summary */}
      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="p-4">
          <div className="flex items-center gap-2 text-neutral-400">
            <Wallet className="size-4" />
            <span className="text-xs font-medium">Average package</span>
          </div>
          <div className="mt-1 font-serif text-xl font-semibold text-neutral-800">
            {colleges[0].currency === 'INR' ? '₹' : '$'}{avgPackage.toLocaleString('en-IN')}
          </div>
          <div className="text-xs text-neutral-400">/ year across {colleges.length} colleges</div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-2 text-neutral-400">
            <GraduationCap className="size-4" />
            <span className="text-xs font-medium">Highest package</span>
          </div>
          <div className="mt-1 font-serif text-xl font-semibold text-indigo-600">
            {colleges[0].currency === 'INR' ? '₹' : '$'}{highestPackage.toLocaleString('en-IN')}
          </div>
          <div className="text-xs text-neutral-400">{colleges[highestIdx].name}</div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-2 text-neutral-400">
            <Building2 className="size-4" />
            <span className="text-xs font-medium">Lowest package</span>
          </div>
          <div className="mt-1 font-serif text-xl font-semibold text-emerald-600">
            {colleges[0].currency === 'INR' ? '₹' : '$'}{lowestPackage.toLocaleString('en-IN')}
          </div>
          <div className="text-xs text-neutral-400">{colleges[lowestIdx].name}</div>
        </Card>
      </div>

      {/* Difference summary */}
      <Card>
        <h2 className="mb-2 text-sm font-semibold text-neutral-700">Key differences</h2>
        <ul className="space-y-1.5 text-xs text-neutral-600">
          {(() => {
            return [
              `Annual fees range from ₹${lowestPackage.toLocaleString('en-IN')} (${colleges[lowestIdx].name}) to ₹${highestPackage.toLocaleString('en-IN')} (${colleges[highestIdx].name}).`,
              colleges.every((c) => c.placementRate) ? `Highest placement rate: ${colleges[0].name} (${Math.max(...colleges.map((c) => c.placementRate || 0))}%).` : null,
            ]
              .filter(Boolean)
              .map((t, i) => <li key={i}>• {t}</li>);
          })()}
        </ul>
      </Card>
    </div>
  );
}

function AddBar({ onToggle, selected }: { onToggle: (id: string) => void; selected: string[] }) {
  const [list, setList] = useState<College[]>([]);
  const [q, setQ] = useState('');
  useEffect(() => {
    data.colleges.catalog().then((r) => setList(r.colleges.slice(0, 17))).catch(() => setList([]));
  }, []);
  const filtered = list.filter((c) => c.name.toLowerCase().includes(q.toLowerCase()));
  return (
    <Card>
      <h2 className="mb-3 text-sm font-semibold text-neutral-700">Add a college to compare</h2>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search colleges…"
        className="mb-3 w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm outline-none focus:border-indigo-400" />
      <div className="flex flex-wrap gap-2">
        {filtered.map((c) => {
          const sel = selected.includes(c.id);
          const disabled = !sel && selected.length >= 3;
          return (
            <button key={c.id} disabled={disabled} onClick={() => onToggle(c.id)}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                sel ? 'border-indigo-500 bg-indigo-50 text-indigo-700' : 'border-neutral-200 text-neutral-600 hover:border-indigo-300'
              } ${disabled ? 'cursor-not-allowed opacity-40' : ''}`}>
              {c.name}
            </button>
          );
        })}
      </div>
    </Card>
  );
}
