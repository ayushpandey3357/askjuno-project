// ============================================================================
// ASK JUNO — College Comparison (up to 3)
// ============================================================================
import { useEffect, useState, useCallback } from 'react';
import { X, ExternalLink, GitCompare } from 'lucide-react';
import { api, type College } from '../lib/api';
import { Card, EmptyState, LoadingState } from './ui';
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
      const res = await api.colleges.compare(collegeIds);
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

  const rows: { label: string; get: (c: College) => string | number }[] = [
    { label: 'Location', get: (c) => `${c.city}, ${c.country}` },
    { label: 'Type', get: (c) => c.type },
    { label: 'Annual fees', get: (c) => `${c.annualFees.toLocaleString('en-IN')} ${c.currency}` },
    { label: 'Courses', get: (c) => c.courses.join(', ') },
    { label: 'Admission', get: (c) => c.admission },
    { label: 'Placement', get: (c) => c.placements },
    { label: 'Ranking', get: (c) => c.ranking || '—' },
    { label: 'Accreditation', get: (c) => c.accreditation },
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-neutral-800">College Comparison</h1>
          <p className="text-sm text-neutral-500">Compare up to 3 colleges side by side.</p>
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
            {rows.map((r) => (
              <tr key={r.label} className="border-b border-neutral-100">
                <td className="p-4 text-sm font-medium text-neutral-500">{r.label}</td>
                {colleges.map((c) => <td key={c.id} className="p-4 text-sm text-neutral-700">{r.get(c)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

function AddBar({ onToggle, selected }: { onToggle: (id: string) => void; selected: string[] }) {
  const [list, setList] = useState<College[]>([]);
  const [q, setQ] = useState('');
  useEffect(() => {
    api.colleges.catalog().then((r) => setList(r.colleges.slice(0, 17))).catch(() => setList([]));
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
