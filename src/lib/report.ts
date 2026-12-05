// ============================================================================
// ASK JUNO — CSV report generator
// ============================================================================
//
// Builds a downloadable CSV report containing the student's complete admission
// preferences, college recommendations and scholarship information.
//
// Only ACTUAL collected information is written. Unavailable fields are left
// blank rather than invented. The CSV is generated both for direct download
// (frontend) and is re-generated on the backend for the email attachment, so
// the column structure lives here and is mirrored in server/email.ts.
// ============================================================================

import type {
  Recommendation,
  Scholarship,
  StudentProfile,
  Loan,
} from '../types';
import { feeInINR } from '../data';

/**
 * Escape a single CSV field per RFC 4180: wrap in quotes if it contains a
 * comma, quote, or newline; double any embedded quotes.
 */
function escapeCsv(value: string | number): string {
  if (value == null) return '';
  const s = String(value);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/** Build a single CSV row from an array of values. */
function row(values: (string | number)[]): string {
  return values.map(escapeCsv).join(',');
}

/** Format a budget value in INR with grouping, or blank if empty. */
function formatINR(value: number | '' | undefined): string {
  if (value === '' || value == null || Number.isNaN(Number(value))) return '';
  return `₹${Number(value).toLocaleString('en-IN')}`;
}

/**
 * Generate the full admission report as a CSV string.
 *
 * Sections:
 *   1. Student Information
 *   2. College Recommendations
 *   3. Scholarship Information
 */
export function buildReportCSV(
  profile: StudentProfile,
  recommendations: Recommendation[],
  scholarships: Scholarship[]
): string {
  const lines: string[] = [];

  // -------------------------------------------------------------------------
  // Section 1: Student Information
  // -------------------------------------------------------------------------
  lines.push(row(['Section', 'Field', 'Value']));
  lines.push(row(['Student Information', 'Full name', profile.studentName || '']));
  lines.push(row(['Student Information', 'Email address', profile.studentEmail || '']));
  lines.push(row(['Student Information', 'Study destination', profile.destination || '']));
  lines.push(row(['Student Information', 'Preferred country', profile.destination === 'India' ? 'India' : profile.location && profile.destination === 'Abroad' ? profile.location : profile.destination || '']));
  lines.push(row(['Student Information', 'Preferred state / city', profile.location || '']));
  lines.push(row(['Student Information', 'Programme level', profile.level || '']));
  lines.push(row(['Student Information', 'Preferred course', profile.course || '']));
  lines.push(row(['Student Information', 'Examination name', profile.examName || '']));
  lines.push(
    row([
      'Student Information',
      'Academic marks / percentage / CGPA',
      profile.marks !== '' ? `${profile.marks}%` : '',
    ])
  );
  lines.push(row(['Student Information', 'Passing year', profile.passingYear || '']));
  if (profile.entranceScore !== '' && profile.entranceScore != null) {
    lines.push(
      row(['Student Information', 'Entrance examination score', `${profile.entranceScore}%`])
    );
  } else {
    lines.push(row(['Student Information', 'Entrance examination score', '']));
  }
  lines.push(row(['Student Information', 'Annual tuition budget', formatINR(profile.budget)]));
  lines.push(
    row(['Student Information', 'Accommodation preference', profile.accommodation || ''])
  );
  lines.push(
    row([
      'Student Information',
      'Monthly accommodation budget',
      formatINR(profile.hostelBudget),
    ])
  );
  if (profile.services && profile.services.length > 0) {
    const svcLabels: Record<string, string> = {
      scholarship: 'Scholarship',
      loan: 'Loan',
      sop: 'Free SOP',
      ielts: 'Free IELTS Class',
      internship: 'Free Guaranteed Internships',
      lor: 'LOR Keywords',
    };
    lines.push(
      row([
        'Student Information',
        'Additional services',
        profile.services.map((sv) => svcLabels[sv] || sv).join(', '),
      ])
    );
  }
  lines.push(''); // blank separator

  // -------------------------------------------------------------------------
  // Section 2: College Recommendations
  // -------------------------------------------------------------------------
  lines.push(
    row([
      'College',
      'College name',
      'Location',
      'Course availability',
      'Annual tuition fees',
      'Hostel / accommodation fees',
      'Admission eligibility',
      'Previous-year cutoff',
      'Placement information',
      'College website',
      'Official admission link',
      'Data source',
    ])
  );
  for (const rec of recommendations) {
    const c = rec.college;
    const cutoff = profile.level ? c.cutoff[profile.level] : 0;
    lines.push(
      row([
        'College',
        c.name,
        `${c.city}, ${c.state}, ${c.country}`,
        c.courses.join(', '),
        feeInINR(c).toLocaleString('en-IN'),
        c.hostel && c.hostel !== 'See official website' ? c.hostel : '',
        c.admission,
        cutoff > 0 ? `${cutoff}%` : '',
        c.placements && c.placements !== 'See official website' ? c.placements : '',
        c.sourceUrl,
        c.sourceUrl,
        c.source,
      ])
    );
  }
  if (recommendations.length === 0) {
    lines.push(
      row(['College', '(no recommendations were generated)', '', '', '', '', '', '', '', '', '', ''])
    );
  }
  lines.push(''); // blank separator

  // -------------------------------------------------------------------------
  // Section 3: Scholarship Information
  // -------------------------------------------------------------------------
  lines.push(
    row([
      'Scholarship',
      'Scholarship name',
      'Eligibility',
      'Scholarship amount',
      'Application deadline',
      'Official application link',
    ])
  );
  for (const s of scholarships) {
    lines.push(
      row([
        'Scholarship',
        s.name,
        s.eligibility,
        s.amount,
        s.deadline,
        s.link,
      ])
    );
  }
  if (scholarships.length === 0) {
    lines.push(row(['Scholarship', '(no scholarships matched)', '', '', '', '']));
  }

  return lines.join('\n');
}

/**
 * Generate a suggested filename for the CSV report.
 */
export function reportFilename(email?: string): string {
  const slug = (email || 'student')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'student';
  return `askjuno-admission-report-${slug}.csv`;
}

/**
 * Trigger a browser download of a base64-encoded PDF.
 */
export function downloadPDF(filename: string, base64: string): void {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const blob = new Blob([bytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Trigger a browser download of the CSV content.
 */
export function downloadCSV(filename: string, csv: string): void {
  // Prepend BOM so Excel renders UTF-8 correctly.
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ============================================================================
// Client-side PDF report (jsPDF)
// ============================================================================
//
// Generates a branded, multi-section A4 PDF report entirely in the browser —
// no backend required. Used by the standalone (frontend-only) export path.
// ============================================================================

function fmtINR(v: number | '' | undefined): string {
  if (v === '' || v == null || Number.isNaN(Number(v))) return '—';
  return `₹${Number(v).toLocaleString('en-IN')}`;
}

/**
 * Build a personalised admission report as a base64 PDF string (for download
 * or WhatsApp attachment in the standalone demo).
 */
export async function buildClientPDF(
  profile: StudentProfile,
  recommendations: Recommendation[],
  scholarships: Scholarship[],
  loans: Loan[] = []
): Promise<string> {
  // jsPDF is large — load it lazily so it doesn't bloat the main bundle.
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 40;
  const contentW = pageW - margin * 2;
  let y = margin;

  const ensureSpace = (need: number) => {
    if (y + need > pageH - margin) {
      doc.addPage();
      y = margin;
    }
  };

  const sectionTitle = (title: string) => {
    ensureSpace(40);
    doc.setFillColor(99, 102, 241);
    doc.rect(margin, y, contentW, 22, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(title, margin + 10, y + 15);
    y += 34;
    doc.setTextColor(30, 30, 30);
  };

  const kv = (label: string, value: string) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(110, 110, 110);
    doc.text(label, margin, y);
    doc.setTextColor(20, 20, 20);
    doc.text(value, margin + 150, y);
    y += 18;
  };

  // ---- Header ----
  doc.setFillColor(99, 102, 241);
  doc.rect(0, 0, pageW, 70, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text('ASK JUNO', margin, 40);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('Personalised College Admission Report', margin, 58);
  y = 90;

  // ---- Student profile ----
  sectionTitle('Student Profile');
  kv('Name', profile.studentName || '—');
  kv('Email', profile.studentEmail || '—');
  kv('Destination', profile.destination || '—');
  kv('Location', profile.location || 'Open to suggestions');
  kv('Programme', profile.level || '—');
  kv('Course', profile.course || '—');

  // ---- Academic details ----
  sectionTitle('Academic Details');
  kv('Examination', profile.examName || '—');
  kv('Marks / Percentage', profile.marks ? `${profile.marks}%` : '—');
  kv('Passing year', profile.passingYear || '—');
  kv('Entrance score', profile.entranceScore ? `${profile.entranceScore}%` : '—');

  // ---- Preferences ----
  sectionTitle('Budget & Accommodation');
  kv('Annual tuition budget', fmtINR(profile.budget));
  kv('Accommodation', profile.accommodation || '—');
  kv('Monthly stay budget', fmtINR(profile.hostelBudget));

  // ---- College recommendations ----
  sectionTitle('Recommended Colleges');
  for (const rec of recommendations) {
    const c = rec.college;
    ensureSpace(90);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(`${c.name}  (${rec.risk} · ${rec.score})`, margin, y);
    y += 16;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(80, 80, 80);
    doc.text(`${c.city}, ${c.country} · ${c.courses.join(', ')}`, margin, y);
    y += 14;
    doc.text(`Fees: ${fmtINR(feeInINR(c))} · ${c.admission}`, margin, y);
    y += 14;
    doc.text(`Placement: ${c.placements}`, margin, y);
    y += 14;
    doc.setTextColor(20, 20, 20);
    y += 6;
  }
  if (recommendations.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(10);
    doc.setTextColor(120, 120, 120);
    doc.text('No recommendations were generated for the current preferences.', margin, y);
    y += 16;
  }

  // ---- Scholarships ----
  sectionTitle('Scholarships');
  for (const s of scholarships) {
    ensureSpace(48);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(s.name, margin, y);
    y += 14;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(80, 80, 80);
    doc.text(`${s.amount} · due ${s.deadline}`, margin, y);
    y += 13;
    doc.text(s.eligibility, margin, y);
    y += 8;
    doc.setTextColor(20, 20, 20);
  }

  // ---- Loans ----
  if (loans.length) {
    sectionTitle('Education Loans');
    for (const l of loans) {
      ensureSpace(48);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.text(l.name, margin, y);
      y += 14;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(80, 80, 80);
      doc.text(`${l.bank} · ${l.amount} · ${l.interest} · ${l.tenure}`, margin, y);
      y += 13;
      doc.text(l.eligibility, margin, y);
      y += 8;
      doc.setTextColor(20, 20, 20);
    }
  }

  // ---- Footer note ----
  ensureSpace(40);
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8);
  doc.setTextColor(140, 140, 140);
  doc.text(
    'Generated by ASK JUNO · Recommendations are estimates based on the data provided and are not admission guarantees.',
    margin,
    y
  );

  return doc.output('datauristring').split(',')[1];
}
