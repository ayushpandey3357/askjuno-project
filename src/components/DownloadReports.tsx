// ============================================================================
// ASK JUNO — Download Reports (dashboard section)
// ============================================================================
// Lets the student generate and download their CSV and PDF admission reports,
// and lists their persisted report delivery history (email / WhatsApp / download
// with status). All data comes from the backend database.
// ============================================================================
import { useEffect, useState, useCallback } from 'react';
import { FileText, Download, Mail, MessageCircle, FileDown, CheckCircle2, XCircle, Clock } from 'lucide-react';
import { data } from '../lib/store';
import { type ReportRecord } from '../lib/api';
import { useAuth } from '../lib/auth';
import { downloadCSV, downloadPDF } from '../lib/report';
import { Card, EmptyState, LoadingState, Button, Badge } from './ui';

const STATUS_TONE: Record<string, 'emerald' | 'rose' | 'amber'> = {
  sent: 'emerald',
  failed: 'rose',
  pending: 'amber',
};

const CHANNEL_ICON: Record<string, React.ReactNode> = {
  email: <Mail className="size-4" />,
  whatsapp: <MessageCircle className="size-4" />,
  download: <FileDown className="size-4" />,
};

export function DownloadReports() {
  const { user } = useAuth();
  const [reports, setReports] = useState<ReportRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await data.reports.list();
      setReports(res.reports);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const genCSV = async () => {
    setBusy(true); setMsg(null);
    try {
      const res = await data.reports.generate(user?.email || undefined);
      if (res.success && res.csv) {
        downloadCSV(res.filename || 'askjuno-admission-report.csv', res.csv);
        setMsg({ ok: true, text: `CSV report generated (${res.provider}). Downloaded to your device.` });
      } else {
        setMsg({ ok: false, text: res.error || 'CSV generation failed.' });
      }
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'CSV generation failed.' });
    } finally { setBusy(false); }
  };

  const genPDF = async () => {
    setBusy(true); setMsg(null);
    try {
      const res = await data.reports.pdf();
      if (res.success && res.pdf) {
        downloadPDF(res.filename, res.pdf);
        setMsg({ ok: true, text: 'PDF report generated and downloaded.' });
        load();
      } else {
        setMsg({ ok: false, text: (res as { error?: string }).error || 'PDF generation failed.' });
      }
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'PDF generation failed.' });
    } finally { setBusy(false); }
  };

  if (loading) return <LoadingState label="Loading reports…" />;

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-neutral-800">Download Reports</h1>
        <p className="text-sm text-neutral-500">Generate and download your admission reports, and review your delivery history.</p>
      </div>

      <Card>
        <h2 className="mb-1 text-sm font-semibold text-neutral-700">Generate report</h2>
        <p className="mb-3 text-xs text-neutral-500">Download a CSV or a branded PDF summary of your profile, recommendations and scholarships.</p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={genCSV} disabled={busy}><Download className="size-4" /> {busy ? 'Working…' : 'Download CSV report'}</Button>
          <Button variant="secondary" onClick={genPDF} disabled={busy}><FileText className="size-4" /> {busy ? 'Working…' : 'Download PDF report'}</Button>
        </div>
        {msg && (
          <div className={`mt-3 flex items-center gap-2 rounded-lg p-2.5 text-sm ${msg.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
            {msg.ok ? <CheckCircle2 className="size-4" /> : <XCircle className="size-4" />}
            {msg.text}
          </div>
        )}
      </Card>

      <Card>
        <h2 className="mb-3 text-sm font-semibold text-neutral-700">Delivery history</h2>
        {reports.length === 0 ? (
          <EmptyState icon={<FileText className="size-8" />} title="No reports yet" description="Generate a report above to see your delivery history here." />
        ) : (
          <div className="space-y-2">
            {reports.map((r) => (
              <div key={r.id} className="flex items-center gap-3 rounded-lg bg-neutral-50 px-3 py-2.5">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-white text-neutral-400">{CHANNEL_ICON[r.channel] || <FileText className="size-4" />}</span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-neutral-700">{r.channel} · {r.format.toUpperCase()}</div>
                  <div className="truncate text-xs text-neutral-400">{r.recipient} · {new Date(r.createdAt).toLocaleString()}</div>
                </div>
                <Badge tone={STATUS_TONE[r.status] || 'neutral'}>
                  {r.status === 'sent' ? <CheckCircle2 className="size-3" /> : r.status === 'failed' ? <XCircle className="size-3" /> : <Clock className="size-3" />}
                  {r.status}
                </Badge>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
