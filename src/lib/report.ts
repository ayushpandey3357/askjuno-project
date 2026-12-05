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
