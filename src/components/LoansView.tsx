// ============================================================================
// ASK JUNO — Education Loans
// ============================================================================
// Lists available education loans and provides an interactive EMI calculator.

import { useEffect, useState, useCallback, useMemo } from 'react';
import {
  Banknote,
  Calculator,
  ExternalLink,
  CheckCircle2,
  Info,
} from 'lucide-react';
import { data } from '../lib/store';
import { type Loan } from '../types';
import { Card, LoadingState, EmptyState, Badge } from './ui';
import { LOANS } from '../data';

export function LoansView() {
  const [loans, setLoans] = useState<Loan[]>([]);
  const [loading, setLoading] = useState(true);

  // EMI calculator inputs
  const [principal, setPrincipal] = useState(1000000);
  const [rate, setRate] = useState(9.5);
  const [tenure, setTenure] = useState(10);

  const load = useCallback(async () => {
    try {
      const res = await data.loans();
      setLoans(res);
    } catch {
      setLoans(LOANS);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // EMI = P × r × (1+r)^n / ((1+r)^n − 1), r = monthly rate, n = months
  const emi = useMemo(() => {
    const r = rate / 100 / 12;
    const n = tenure * 12;
    if (r === 0) return principal / n;
    const factor = Math.pow(1 + r, n);
    return (principal * r * factor) / (factor - 1);
  }, [principal, rate, tenure]);

  const totalPayment = emi * tenure * 12;
  const totalInterest = totalPayment - principal;

  if (loading) return <LoadingState label="Loading loans…" />;

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-neutral-800">Education Loans</h1>
        <p className="text-sm text-neutral-500">
          Explore loan options and estimate your monthly EMI.
        </p>
      </div>

      {/* EMI Calculator */}
      <Card>
        <div className="mb-4 flex items-center gap-2">
          <Calculator className="size-5 text-indigo-600" />
          <h2 className="text-sm font-semibold text-neutral-800">EMI Calculator</h2>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {/* Inputs */}
          <div className="space-y-4">
            <Slider
              label="Loan amount (₹)"
              value={principal}
              min={50000}
              max={10000000}
              step={50000}
              fmt={(v) => `₹${Number(v).toLocaleString('en-IN')}`}
              onChange={setPrincipal}
            />
            <Slider
              label="Interest rate (% p.a.)"
              value={rate}
              min={7}
              max={15}
              step={0.05}
              fmt={(v) => `${Number(v).toFixed(2)}%`}
              onChange={setRate}
            />
            <Slider
              label="Repayment tenure (years)"
              value={tenure}
              min={1}
              max={20}
              step={1}
              fmt={(v) => `${v} years`}
              onChange={setTenure}
            />
          </div>

          {/* Results */}
          <div className="rounded-xl bg-gradient-to-br from-indigo-50 to-violet-50 p-5">
            <div className="text-xs font-medium uppercase tracking-wide text-neutral-500">
              Monthly EMI
            </div>
            <div className="mt-1 font-serif text-3xl font-semibold text-indigo-700">
              ₹{Math.round(emi).toLocaleString('en-IN')}
            </div>
            <div className="mt-4 space-y-2 text-sm">
              <ResultRow label="Total loan" value={`₹${principal.toLocaleString('en-IN')}`} />
              <ResultRow
                label="Total interest"
                value={`₹${Math.round(totalInterest).toLocaleString('en-IN')}`}
              />
              <ResultRow
                label="Total repayment"
                value={`₹${Math.round(totalPayment).toLocaleString('en-IN')}`}
              />
            </div>
            <div className="mt-4 flex items-start gap-1.5 text-xs text-neutral-500">
              <Info className="size-3.5 shrink-0 mt-0.5" />
              <span>
                Estimates only. Actual rates and terms vary by lender and eligibility.
              </span>
            </div>
          </div>
        </div>
      </Card>

      {/* Loan options */}
      <div>
        <h2 className="mb-3 text-sm font-semibold text-neutral-700">Available loan options</h2>
        {loans.length === 0 ? (
          <EmptyState
            icon={<Banknote className="size-8" />}
            title="No loan options available"
            description="Loan options will appear here once loaded."
          />
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {loans.map((l) => (
              <Card key={l.id} className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-neutral-800">{l.name}</h3>
                    <p className="text-xs text-neutral-400">{l.bank}</p>
                  </div>
                  {l.verified && (
                    <Badge tone="emerald">
                      <CheckCircle2 className="size-3" /> Verified
                    </Badge>
                  )}
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <div className="text-neutral-400">Loan amount</div>
                    <div className="font-medium text-neutral-700">{l.amount}</div>
                  </div>
                  <div>
                    <div className="text-neutral-400">Interest</div>
                    <div className="font-medium text-neutral-700">{l.interest}</div>
                  </div>
                  <div>
                    <div className="text-neutral-400">Tenure</div>
                    <div className="font-medium text-neutral-700">{l.tenure}</div>
                  </div>
                </div>
                <p className="mt-3 text-xs text-neutral-500">{l.eligibility}</p>
                <a
                  href={l.link}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline"
                >
                  Apply / Learn more <ExternalLink className="size-3" />
                </a>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  step,
  fmt,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  fmt: (v: number) => string;
  onChange: (v: number) => void;
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <label className="text-xs font-medium text-neutral-600">{label}</label>
        <span className="text-xs font-semibold text-indigo-600">{fmt(value)}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-indigo-600"
      />
    </div>
  );
}

function ResultRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-neutral-500">{label}</span>
      <span className="font-medium text-neutral-800">{value}</span>
    </div>
  );
}
