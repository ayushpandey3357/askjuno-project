// ============================================================================
// ASK JUNO — Report Delivery (email CSV / WhatsApp PDF)
// ============================================================================
// Shown after signup + guest data migration. Asks "How would you like to
// receive your personalised admission report?" with two options:
//   OPTION A — Email (CSV): sends the CSV report by email (requires consent).
//   OPTION B — WhatsApp (PDF): sends the PDF report via WhatsApp Cloud API
//              (requires consent + valid E.164 phone). Falls back to a PDF
//              download when WhatsApp is not configured or delivery fails.
// A direct CSV/PDF download is always available too.
// ============================================================================
import { useEffect, useState } from 'react';
import { Mail, MessageCircle, FileDown, FileText, CheckCircle2, AlertTriangle, Loader2, ShieldCheck } from 'lucide-react';
import { data } from '../lib/store';
import { useAuth } from '../lib/auth';
import { downloadCSV, downloadPDF } from '../lib/report';
import { Card, Button } from './ui';

type Channel = 'email' | 'whatsapp';

export function ReportDelivery({ onDone }: { onDone: () => void }) {
  const { user } = useAuth();
  const [channel, setChannel] = useState<Channel | null>(null);
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState('');
  const [emailConsent, setEmailConsent] = useState(false);
  const [whatsappConsent, setWhatsappConsent] = useState(false);
  const [whatsappAvailable, setWhatsappAvailable] = useState<boolean | null>(null);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    data.whatsapp.status().then((r) => setWhatsappAvailable(r.available)).catch(() => setWhatsappAvailable(false));
  }, []);

  const send = async () => {
    if (!channel) return;
    setSending(true);
    setResult(null);
    try {
      if (channel === 'email') {
        if (!emailConsent) { setSending(false); setResult({ ok: false, message: 'Please consent to email delivery.' }); return; }
        const res = await data.reports.email(email, true);
        if (res.success) {
          if (res.csv && res.filename) downloadCSV(res.filename, res.csv);
          setResult({
            ok: true,
            message: `Your CSV report has been sent to ${email}. (${res.provider}${res.note ? ' — ' + res.note : ''}) A copy was also downloaded.`,
          });
        } else {
          setResult({ ok: false, message: res.error || 'Email delivery failed.' });
        }
      } else {
        if (!whatsappConsent) { setSending(false); setResult({ ok: false, message: 'Please consent to WhatsApp delivery.' }); return; }
        const res = await data.reports.whatsapp(phone, true);
        if (res.success && res.delivered) {
          setResult({ ok: true, message: `Your PDF report has been sent to ${phone} via WhatsApp. (${res.provider})` });
        } else if (res.success && !res.delivered) {
          // Not configured / fallback — PDF available for download.
          if (res.pdf && res.filename) downloadPDF(res.filename, res.pdf);
          setResult({ ok: true, message: res.note || 'WhatsApp delivery is not available right now. The PDF report has been downloaded to your device.' });
        } else {
          setResult({ ok: false, message: res.error || 'WhatsApp delivery failed.' });
        }
      }
    } catch (e) {
      setResult({ ok: false, message: e instanceof Error ? e.message : 'Delivery failed.' });
    } finally {
      setSending(false);
    }
  };

  const downloadPdf = async () => {
    setSending(true);
    try {
      const res = await data.reports.pdf();
      if (res.success && res.pdf) downloadPDF(res.filename, res.pdf);
      setResult({ ok: true, message: 'PDF report downloaded.' });
    } catch (e) {
      setResult({ ok: false, message: e instanceof Error ? e.message : 'PDF generation failed.' });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="text-center">
        <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-full bg-indigo-50 text-indigo-600">
          <FileText className="size-6" />
        </div>
        <h1 className="text-xl font-semibold text-neutral-800">How would you like to receive your personalised admission report?</h1>
        <p className="mt-2 text-sm text-neutral-500">
          Choose email to receive a CSV report, or WhatsApp to receive a branded PDF report. You can also download both anytime from your dashboard.
        </p>
      </div>

      {/* Channel selection */}
      <div className="grid gap-3 sm:grid-cols-2">
        <button
          onClick={() => setChannel(channel === 'email' ? null : 'email')}
          className={`rounded-2xl border p-5 text-left transition ${
            channel === 'email' ? 'border-indigo-600 bg-indigo-50 ring-2 ring-indigo-200' : 'border-neutral-200 bg-white hover:border-indigo-400'
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="grid h-10 w-10 place-items-center rounded-full bg-indigo-600 text-white"><Mail className="size-5" /></div>
            {channel === 'email' && <CheckCircle2 className="size-5 text-indigo-600" />}
          </div>
          <h3 className="mt-3 font-semibold text-neutral-800">Email report (CSV)</h3>
          <p className="mt-1 text-xs text-neutral-500">We'll email a downloadable CSV with your profile, recommendations, fees and scholarships.</p>
        </button>

        <button
          onClick={() => setChannel(channel === 'whatsapp' ? null : 'whatsapp')}
          className={`rounded-2xl border p-5 text-left transition ${
            channel === 'whatsapp' ? 'border-emerald-600 bg-emerald-50 ring-2 ring-emerald-200' : 'border-neutral-200 bg-white hover:border-emerald-400'
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="grid h-10 w-10 place-items-center rounded-full bg-emerald-600 text-white"><MessageCircle className="size-5" /></div>
            {channel === 'whatsapp' && <CheckCircle2 className="size-5 text-emerald-600" />}
          </div>
          <h3 className="mt-3 font-semibold text-neutral-800">WhatsApp report (PDF)</h3>
          <p className="mt-1 text-xs text-neutral-500">We'll send a branded PDF report to your WhatsApp number.</p>
          {whatsappAvailable === false && (
            <p className="mt-2 rounded-md bg-amber-50 px-2 py-1 text-[11px] text-amber-700">WhatsApp not configured — PDF will be downloaded instead.</p>
          )}
        </button>
      </div>

      {/* Channel form */}
      {channel === 'email' && (
        <Card>
          <label className="mb-1 block text-xs font-medium text-neutral-500">Email address</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-300"
          />
          <label className="mt-3 flex items-start gap-2 text-xs text-neutral-500">
            <input type="checkbox" checked={emailConsent} onChange={(e) => setEmailConsent(e.target.checked)} className="mt-0.5 size-4 rounded accent-indigo-600" />
            <span>I consent to receive my admission report by email at the address above.</span>
          </label>
        </Card>
      )}

      {channel === 'whatsapp' && (
        <Card>
          <label className="mb-1 block text-xs font-medium text-neutral-500">WhatsApp number (with country code)</label>
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+919876543210"
            className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-300"
          />
          <label className="mt-3 flex items-start gap-2 text-xs text-neutral-500">
            <input type="checkbox" checked={whatsappConsent} onChange={(e) => setWhatsappConsent(e.target.checked)} className="mt-0.5 size-4 rounded accent-emerald-600" />
            <span>I consent to receive my admission report (PDF) via WhatsApp at the number above.</span>
          </label>
        </Card>
      )}

      {/* Result */}
      {result && (
        <div className={`flex items-start gap-2.5 rounded-xl p-3.5 text-sm ${result.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
          {result.ok ? <CheckCircle2 className="size-4 shrink-0" /> : <AlertTriangle className="size-4 shrink-0" />}
          <span>{result.message}</span>
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-wrap gap-2">
        <Button onClick={send} disabled={sending || !channel}>
          {sending ? <Loader2 className="size-4 animate-spin" /> : channel === 'email' ? 'Send CSV by email' : 'Send PDF via WhatsApp'}
        </Button>
        <Button variant="secondary" onClick={downloadPdf} disabled={sending}>
          <FileDown className="size-4" /> Download PDF
        </Button>
        <Button variant="ghost" onClick={onDone}>Go to dashboard</Button>
      </div>

      <p className="flex items-center justify-center gap-1.5 text-center text-[11px] text-neutral-400">
        <ShieldCheck className="size-3.5" /> We only send reports to the contact details you provide, with your explicit consent. Credentials are kept on the backend.
      </p>
    </div>
  );
}
