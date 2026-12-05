// ============================================================================
// ASK JUNO — PDF report generator
// ============================================================================
//
// Builds a professionally branded PDF admission report for the WhatsApp (PDF)
// delivery option and for direct download. Uses pdf-lib (pure JS, no native
// deps). Only ACTUAL collected data is written; unavailable fields are left
// blank rather than invented.
// ============================================================================

import {
  PDFDocument,
  rgb,
  StandardFonts,
} from 'pdf-lib';

// ASK JUNO brand palette.
const COLORS = {
  indigo: rgb(0.302, 0.380, 0.890),
  indigoDark: rgb(0.204, 0.267, 0.741),
  ink: rgb(0.157, 0.165, 0.176),
  muted: rgb(0.498, 0.510, 0.541),
  faint: rgb(0.898, 0.902, 0.922),
  line: rgb(0.937, 0.941, 0.957),
  white: rgb(1, 1, 1),
  emerald: rgb(0.157, 0.525, 0.392),
  amber: rgb(0.843, 0.573, 0.145),
};

const PAGE_W = 595.28; // A4 portrait (pt)
const PAGE_H = 841.89;
const MARGIN = 56;
const CONTENT_W = PAGE_W - MARGIN * 2;

function fmtINR(v) {
  if (v === '' || v == null || Number.isNaN(Number(v))) return '';
  return `₹${Number(v).toLocaleString('en-IN')}`;
}

function feeInINR(c) {
  const FX = { INR: 1, USD: 84, GBP: 105, EUR: 92, CAD: 61, AUD: 55 };
  return c.annualFees * (FX[c.currency] ?? 1);
}

// Escape text for PDF (pdf-lib handles unicode via standard fonts for ASCII;
// we keep to latin-safe content and use Helvetica).
function esc(s) {
  return String(s ?? '').replace(/[^\x20-\x7E]/g, '?');
}

export async function buildReportPDF(profile, recommendations, scholarships, loans = []) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  doc.setTitle('ASK JUNO — Personalised Admission Report');
  doc.setAuthor('ASK JUNO');

  let y = PAGE_H - MARGIN;
  const newPage = () => {
    const page = doc.addPage([PAGE_W, PAGE_H]);
    y = PAGE_H - MARGIN;
    return page;
  };
  let page = doc.addPage([PAGE_W, PAGE_H]);

  const ensureSpace = (needed) => {
    if (y - needed < MARGIN) {
      page = newPage();
      y = PAGE_H - MARGIN;
    }
  };

  const heading = (text, color = COLORS.indigo) => {
    ensureSpace(46);
    page.drawText(text, { x: MARGIN, y, size: 15, font: bold, color });
    y -= 10;
    page.drawLine({ start: { x: MARGIN, y }, end: { x: MARGIN + CONTENT_W, y }, thickness: 1, color: COLORS.line });
    y -= 16;
  };

  const body = (text, opts = {}) => {
    ensureSpace(opts.space ?? 16);
    const size = opts.size ?? 10.5;
    const color = opts.color ?? COLORS.ink;
    const lineH = size + 5;
    const lines = wrapText(esc(text), size, font, CONTENT_W);
    for (const ln of lines) {
      page.drawText(ln, { x: MARGIN + (opts.indent ?? 0), y, size, font, color });
      y -= lineH;
    }
    y -= (opts.space ?? 6) - lineH;
  };

  const field = (label, value) => {
    if (value === '' || value == null) return;
    ensureSpace(16);
    page.drawText(esc(label), { x: MARGIN, y, size: 10.5, font, color: COLORS.muted });
    const lw = font.widthOfTextAtSize(esc(label), 10.5);
    page.drawText(esc(String(value)), { x: MARGIN + lw + 6, y, size: 10.5, font: bold, color: COLORS.ink });
    y -= 17;
  };

  const wrapText = (text, size, fnt, maxWidth) => {
    const words = text.split(' ');
    const lines = [];
    let cur = '';
    for (const w of words) {
      const test = cur ? cur + ' ' + w : w;
      try {
        if (fnt.widthOfTextAtSize(test, size) > maxWidth) {
          if (cur) lines.push(cur);
          cur = w;
        } else {
          cur = test;
        }
      } catch {
        cur = test;
      }
    }
    if (cur) lines.push(cur);
    return lines.length ? lines : [''];
  };

  // ---------------- Header / branding ----------------
  ensureSpace(60);
  page.drawRectangle({ x: 0, y: PAGE_H - 90, width: PAGE_W, height: 90, color: COLORS.indigo });
  page.drawText('ASK JUNO', { x: MARGIN, y: PAGE_H - 50, size: 26, font: bold, color: COLORS.white });
  page.drawText('AI-Powered College Admission Report', { x: MARGIN, y: PAGE_H - 68, size: 11, font, color: COLORS.faint });
  page.drawText(new Date().toLocaleDateString('en-GB'), { x: PAGE_W - MARGIN - 130, y: PAGE_H - 62, size: 10, font, color: COLORS.faint });
  y = PAGE_H - 110;

  const name = profile.fullName || profile.studentName || 'Student';
  body(`Personalised admission report prepared for ${name}.`, { color: COLORS.muted });

  // ---------------- Personal information ----------------
  heading('1 · Personal Information');
  field('Student name', profile.fullName || profile.studentName);
  field('Email', profile.studentEmail || profile.email);
  field('Phone', profile.phone);

  // ---------------- Academic profile ----------------
  heading('2 · Academic Profile');
  field('Programme level', profile.programmeLevel || profile.level);
  field('Course', profile.preferredCourse || profile.course);
  field('Examination', profile.examinationName || profile.examName);
  const marks =
    profile.marks != null && profile.marks !== '' ? `${profile.marks}%` :
    profile.percentage ? `${profile.percentage}%` :
    profile.cgpa ? `${profile.cgpa} CGPA` : '';
  field('Marks / CGPA', marks);
  field('Passing year', profile.passingYear);
  field('Entrance exam', profile.entranceExam);
  field('Entrance score', profile.entranceScore != null && profile.entranceScore !== '' ? `${profile.entranceScore}%` : '');

  // ---------------- Admission preferences ----------------
  heading('3 · Admission Preferences');
  field('Destination', profile.destination);
  field('Location', profile.preferredCity || profile.preferredState || profile.preferredCountry || profile.location);
  field('Annual tuition budget', fmtINR(profile.annualTuitionBudget || profile.budget));
  field('Total education budget', fmtINR(profile.totalBudget));
  field('Accommodation', profile.accommodationType || profile.accommodation);
  field('Monthly accommodation budget', fmtINR(profile.accommodationBudget || profile.hostelBudget));

  // ---------------- Recommended colleges ----------------
  heading('4 · Recommended Colleges');
  const recs = (recommendations || []).filter((r) => r.college);
  if (recs.length === 0) {
    body('No recommendations were generated for the current preferences.');
  } else {
    for (let i = 0; i < recs.length; i++) {
      const r = recs[i];
      const c = r.college;
      ensureSpace(58);
      page.drawText(`${i + 1}. ${esc(c.name)}`, { x: MARGIN, y, size: 11, font: bold, color: COLORS.indigoDark });
      y -= 14;
      field('   Location', `${c.city}, ${c.country}`);
      field('   Courses', (c.courses || []).join(', '));
      field('   Annual fees', `${feeInINR(c).toLocaleString('en-IN')} INR`);
      field('   Accommodation', c.hostel && c.hostel !== 'See official website' ? c.hostel : '');
      field('   Admission', c.admission);
      field('   Cutoff', profile.programmeLevel ? (c.cutoff?.[profile.programmeLevel] ? `${c.cutoff[profile.programmeLevel]}%` : '') : '');
      field('   Accreditation', c.accreditation && c.accreditation !== 'See official website' ? c.accreditation : '');
      field('   Placement', c.placements && c.placements !== 'See official website' ? c.placements : '');
      field('   Category', r.risk || r.recommendationCategory || '');
      field('   Website', c.sourceUrl);
      y -= 4;
    }
  }

  // ---------------- Comparison ----------------
  heading('5 · College Comparison');
  const compare = (recommendations || []).filter((r) => r.college).slice(0, 3);
  if (compare.length === 0) {
    body('No colleges selected for comparison.');
  } else {
    const colW = CONTENT_W / (compare.length + 1);
    const rows = [
      ['Location', (c) => `${c.city}, ${c.country}`],
      ['Courses', (c) => (c.courses || []).join(', ')],
      ['Fees / yr (INR)', (c) => feeInINR(c).toLocaleString('en-IN')],
      ['Hostel', (c) => c.hostel && c.hostel !== 'See official website' ? c.hostel : '—'],
      ['Admission', (c) => c.admission],
      ['Placement rate', (c) => (c.placementRate ? `${c.placementRate}%` : '—')],
      ['Ranking', (c) => c.ranking || '—'],
      ['Accreditation', (c) => c.accreditation && c.accreditation !== 'See official website' ? c.accreditation : '—'],
      ['Website', (c) => c.sourceUrl],
    ];
    // header row
    ensureSpace(rows.length * 30 + 20);
    page.drawText('', { x: MARGIN, y, size: 1, font });
    for (let j = 0; j < compare.length; j++) {
      page.drawText(esc(compare[j].college.name).slice(0, 22), { x: MARGIN + (j + 1) * colW, y, size: 9, font: bold, color: COLORS.indigoDark });
    }
    page.drawLine({ start: { x: MARGIN, y: y - 4 }, end: { x: MARGIN + CONTENT_W, y: y - 4 }, thickness: 0.8, color: COLORS.line });
    y -= 18;
    for (const [label, get] of rows) {
      ensureSpace(26);
      page.drawText(esc(label), { x: MARGIN, y, size: 8.5, font: bold, color: COLORS.muted });
      for (let j = 0; j < compare.length; j++) {
        const val = get(compare[j].college);
        const lines = wrapText(esc(String(val)), 8, font, colW - 6);
        let yy = y;
        for (const ln of lines.slice(0, 2)) {
          page.drawText(ln, { x: MARGIN + (j + 1) * colW, y: yy, size: 8, font, color: COLORS.ink });
          yy -= 10;
        }
      }
      y -= 16;
    }
  }

  // ---------------- Scholarships & loans ----------------
  heading('6 · Scholarships & Education Loans');
  if ((scholarships || []).length === 0 && (loans || []).length === 0) {
    body('No scholarships or loans matched at this time.');
  }
  if ((scholarships || []).length > 0) {
    body('Scholarships', { color: COLORS.indigoDark, size: 11 });
    for (const s of scholarships) {
      ensureSpace(44);
      page.drawText(`• ${esc(s.name)}`, { x: MARGIN, y, size: 10, font: bold, color: COLORS.ink });
      y -= 13;
      field('   Eligibility', s.eligibility);
      field('   Amount', s.amount);
      field('   Deadline', s.deadline);
      field('   Apply', s.applicationUrl || s.link);
      y -= 3;
    }
  }
  if ((loans || []).length > 0) {
    body('Education loans', { color: COLORS.indigoDark, size: 11 });
    for (const l of loans) {
      ensureSpace(40);
      page.drawText(`• ${esc(l.name)}`, { x: MARGIN, y, size: 10, font: bold, color: COLORS.ink });
      y -= 13;
      field('   Lender', l.bank);
      field('   Amount', l.amount);
      field('   Interest', l.interest);
      field('   Tenure', l.tenure);
      field('   Link', l.link);
      y -= 3;
    }
  }

  // ---------------- Next steps ----------------
  heading('7 · Next Steps');
  const steps = [
    'Review the recommended colleges and shortlist those that best fit your goals.',
    'Visit the official college websites to verify admission requirements and deadlines.',
    'Track scholarship deadlines and prepare your application documents.',
    'Use your ASK JUNO dashboard to monitor applications and progress.',
  ];
  steps.forEach((s, i) => body(`${i + 1}. ${s}`));

  body('Recommendations are fit estimates, not admission guarantees. Always verify details on the official college website.', { color: COLORS.muted, size: 9 });

  // Footer on last page
  page.drawText('ASK JUNO · Personalised admission guidance', { x: MARGIN, y: 32, size: 8, font, color: COLORS.faint });

  const bytes = await doc.save();
  return Buffer.from(bytes);
}

export function reportPdfFilename(email) {
  const slug = (email || 'student').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'student';
  return `askjuno-admission-report-${slug}.pdf`;
}
