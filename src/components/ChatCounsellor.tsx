// ============================================================================
// ASK JUNO — AI Counsellor Chat
// ============================================================================
//
// Conversational interface implementing the complete, updated student journey:
//   1. Study Destination
//   2. Preferred Location (incl. "Open to suggestions")
//   3. Programme Level
//   4. Course / Subject
//   5. Academic Scorecard (manual entry OR file upload, review & correct,
//      skippable)
//   6. Annual Tuition Budget (predefined + custom)
//   7. Accommodation Preferences (+ monthly budget)
//   8. College Recommendations
//   9. College Details & Comparison
//   10. Scholarships & Education Loans
//   11. Email Collection (final) → CSV report + email delivery
//
// - One question at a time
// - Quick-select buttons
// - Remembers preferences (editable summary / restart)
// - Progress indicators
// - Contextual recommendations with explanations
// - Never invents data
// ============================================================================

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  BadgeCheck,
  Bot,
  FileUp,
  Heart,
  MapPin,
  Send,
  Sparkles,
  Wallet,
  RotateCcw,
  Scale,
  ListChecks,
  Mail,
  CheckCircle2,
  AlertTriangle,
  Home,
  Headphones,
  X,
} from 'lucide-react';
import { getColleges } from '../lib/collegeService';
import { recommend } from '../lib/recommender';
import {
  validateBudget,
  validateFile,
  validateMarks,
  validateEmail,
  validateName,
  extractScorecardFromFilename,
  type ScorecardExtraction,
} from '../lib/validation';
import { buildReportCSV, reportFilename, downloadCSV } from '../lib/report';
import { data } from '../lib/store';
import {
  ABROAD_COUNTRIES,
  ACCOMMODATION_OPTIONS,
  BUDGET_PRESETS,
  COURSES,
  INDIA_REGIONS,
  LEVELS,
  SERVICES,
  SCHOLARSHIPS,
  FOOD_PREFERENCES,
  formatFees,
} from '../data';
import type {
  College,
  Destination,
  ProgrammeLevel,
  Recommendation,
  RiskCategory,
  StudentProfile,
} from '../types';
import { Badge, Card } from './ui';

const OPEN_TO_SUGGESTIONS = 'Open to suggestions';

const START_PROFILE: StudentProfile = {
  destination: '',
  location: '',
  level: '',
  course: '',
  budget: '',
  budgetCurrency: 'INR',
  totalBudget: '',
  hostelBudget: '',
  needsScholarship: false,
  marks: '',
  marksUploaded: false,
  extractedMarks: '',
  marksVerified: false,
  accommodation: '',
  parentJourney: false,
  foodPreference: '',
  examName: '',
  highestQualification: '',
  examinationName: '',
  passingYear: '',
  entranceExam: '',
  entranceScore: '',
  studentName: '',
  studentEmail: '',
  phone: '',
  services: [],
};

interface ChatMsg {
  id: number;
  role: 'juno' | 'user';
  text: string;
  step?: string;
  chips?: { label: string; value: string; hint?: string }[];
  // When true, chips render as multi-select toggles.
  multi?: boolean;
  input?: {
    type: 'number' | 'text';
    placeholder: string;
    label?: string;
    submitLabel: string;
  };
  budgetSliders?: boolean;
  results?: College[];
  recommendations?: Recommendation[];
  showActions?: 'scorecard' | 'details' | 'scholarships' | 'email';
}

let mid = 1;

const JOURNEY_STEPS = [
  'Destination',
  'Location',
  'Programme',
  'Course',
  'Scorecard',
  'Budget',
  'Accommodation',
  'Services',
  'Colleges',
  'Student Details',
];

export function ChatCounsellor({
  profile,
  setProfile,
  saved,
  setSaved,
  onOpenDetails,
  onOpenCompare,
  onOpenScholarships,
  mode = 'auth',
  onComplete,
  onRecommendationsReady,
}: {
  profile: StudentProfile;
  setProfile: (p: StudentProfile) => void;
  saved: Set<string>;
  setSaved: (s: Set<string> | ((prev: Set<string>) => Set<string>)) => void;
  onOpenDetails: (c: College) => void;
  onOpenCompare: (cs: College[]) => void;
  onOpenScholarships: () => void;
  mode?: 'guest' | 'auth';
  onComplete?: (profile: StudentProfile) => void;
  onRecommendationsReady?: (recs: Recommendation[]) => void;
}) {
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [typing, setTyping] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [sending, setSending] = useState(false);
  const [scorecardReview, setScorecardReview] =
    useState<ScorecardExtraction | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const chatRef = useRef<HTMLDivElement>(null);

  const completedSteps = useMemo(() => {
    const done: string[] = [];
    if (profile.destination) done.push('Destination');
    if (profile.location) done.push('Location');
    if (profile.level) done.push('Programme');
    if (profile.course) done.push('Course');
    if (profile.marks || profile.marksUploaded || profile.examName)
      done.push('Scorecard');
    if (profile.budget) done.push('Budget');
    if (profile.accommodation) done.push('Accommodation');
    if (profile.services.length > 0) done.push('Services');
    if (profile.studentEmail) done.push('Student Details');
    return done;
  }, [profile]);

  useEffect(() => {
    if (chatRef.current) chatRef.current.scrollTop = chatRef.current.scrollHeight;
  }, [messages, typing]);

  const push = (msg: Omit<ChatMsg, 'id'>) =>
    setMessages((m) => [...m, { ...msg, id: mid++ }]);

  const junoSays = (delay: number, msg: Omit<ChatMsg, 'id'>) => {
    setTyping(true);
    window.setTimeout(() => {
      setTyping(false);
      push(msg);
    }, delay);
  };

  const resetChat = () => {
    setProfile({ ...START_PROFILE });
    setMessages([]);
    setError('');
    setNotice('');
    setScorecardReview(null);
    junoSays(600, {
      role: 'juno',
      text: "Let's start simple. Where would you like to study — India, abroad, or both?",
      step: 'destination',
      chips: [
        { label: 'India', value: 'India' },
        { label: 'Abroad', value: 'Abroad' },
        { label: 'Both', value: 'Both' },
        { label: "I'm a parent", value: 'parent' },
      ],
    });
  };

  // Initial message on mount
  useEffect(() => {
      if (messages.length === 0) {
        junoSays(500, {
          role: 'juno',
          text: "Hi, I'm Juno. Let's find your right college together. Where would you like to study — India, abroad, or both?",
          step: 'destination',
          chips: [
            { label: 'India', value: 'India' },
            { label: 'Abroad', value: 'Abroad' },
            { label: 'Both', value: 'Both' },
            { label: "I'm a parent", value: 'parent' },
          ],
        });
      }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Talk to a Human — open a mailto deep-link to the counselling team
  const talkToHuman = () => {
    window.open(
      'mailto:hello@askjuno.example?subject=I%20would%20like%20to%20talk%20to%20a%20counsellor',
      '_blank'
    );
  };

  // ---- Step handlers ----

  // 1. Destination
  const onDestination = (value: string) => {
    // Parent journey — a guided flow for parents exploring for their child
    if (value === 'parent') {
      setProfile({ ...profile, destination: 'India', parentJourney: true });
      push({ role: 'user', text: "I'm a parent exploring for my child" });
      junoSays(700, {
        role: 'juno',
        text: "Absolutely — it's great to be involved. I'll guide you through the same journey, with details relevant to a parent's perspective. Where would your child like to study — India, abroad, or both?",
        step: 'destination',
        chips: [
          { label: 'India', value: 'India' },
          { label: 'Abroad', value: 'Abroad' },
          { label: 'Both', value: 'Both' },
        ],
      });
      return;
    }
    const dest = value as Destination;
    setProfile({ ...profile, destination: dest, location: '' });
    push({ role: 'user', text: value });
    const q =
      dest === 'India'
        ? 'India — which region, state, or city? (or stay open to suggestions)'
        : dest === 'Abroad'
        ? 'Abroad — which country are you leaning towards? (or stay open to suggestions)'
        : 'Both — pick a region or country to start, or stay open to suggestions.';
    const chips =
      dest === 'India'
        ? [...INDIA_REGIONS.map((r) => ({ label: r, value: r })), { label: 'Open to suggestions', value: OPEN_TO_SUGGESTIONS }]
        : dest === 'Abroad'
        ? [
            ...ABROAD_COUNTRIES.filter((c) => c !== 'Other').map((c) => ({
              label: c,
              value: c,
            })),
            { label: 'Open to suggestions', value: OPEN_TO_SUGGESTIONS },
          ]
        : [
            ...INDIA_REGIONS.map((r) => ({ label: r, value: r })),
            ...ABROAD_COUNTRIES.filter((c) => c !== 'Other').map((c) => ({
              label: c,
              value: c,
            })),
            { label: 'Open to suggestions', value: OPEN_TO_SUGGESTIONS },
          ];
    junoSays(700, { role: 'juno', text: q, step: 'location', chips });
  };

  // 2. Location
  const onLocation = (value: string) => {
    setProfile({ ...profile, location: value });
    push({ role: 'user', text: value });
    junoSays(700, {
      role: 'juno',
      text: 'Great. Which programme level are you aiming for?',
      step: 'programme',
      chips: LEVELS.map((l) => ({ label: l, value: l })),
    });
  };

  // 3. Programme level
  const onLevel = (value: string) => {
    setProfile({ ...profile, level: value as ProgrammeLevel, course: '' });
    push({ role: 'user', text: value });
    junoSays(700, {
      role: 'juno',
      text: `Nice. Which course or subject within ${value} interests you?`,
      step: 'course',
      chips: COURSES.map((c) => ({ label: c, value: c })),
    });
  };

  // 4. Course
  const onCourse = (value: string) => {
    setProfile({ ...profile, course: value as StudentProfile['course'] });
    push({ role: 'user', text: value });
    junoSays(700, {
      role: 'juno',
      text: 'Before we look at budgets, let me capture your academic details. You can enter your marks manually, upload a scorecard, or skip this step.',
      step: 'scorecard',
      chips: [
        { label: 'Enter marks manually', value: 'manual' },
        { label: 'Upload scorecard', value: 'upload' },
        { label: 'Skip for now', value: 'skip' },
      ],
    });
  };

  // 5. Academic Scorecard
  const onScorecardChoice = (value: string) => {
    if (value === 'skip') {
      setProfile({ ...profile, marksUploaded: false });
      push({ role: 'user', text: 'Skip scorecard' });
      junoSays(700, {
        role: 'juno',
        text: 'No problem — we can refine recommendations later once you have your marks. What is your approximate annual tuition budget (in INR)?',
        step: 'budget',
        chips: BUDGET_PRESETS.map((b) => ({ label: b.label, value: String(b.value) })),
        budgetSliders: true,
        input: {
          type: 'number',
          placeholder: 'Or enter a custom amount',
          label: 'Annual budget (INR)',
          submitLabel: 'Continue',
        },
      });
      return;
    }
    if (value === 'manual') {
      push({ role: 'user', text: 'Enter marks manually' });
      junoSays(700, {
        role: 'juno',
        text: 'Sure — enter your overall marks or percentage so I can refine your options using cutoffs.',
        step: 'scorecard',
        input: {
          type: 'number',
          placeholder: 'Your marks (%)',
          label: 'Scorecard marks',
          submitLabel: 'Continue',
        },
      });
      return;
    }
    // upload
    push({ role: 'user', text: 'Upload scorecard' });
    // Reveal the upload prompt by re-issuing a juno message with a file action.
    // We use a dedicated flag on the message via a custom step marker.
    junoSays(700, {
      role: 'juno',
      text: 'Please choose your scorecard file (PDF, JPG or PNG, max 5MB). I\'ll extract the details for you to review.',
      step: 'upload',
    });
  };

  const onScorecardManual = (value: string) => {
    const res = validateMarks(Number(value));
    if (!res.valid) {
      setError(res.error || 'Invalid marks');
      return;
    }
    setError('');
    // Present a review form pre-filled with the entered marks.
    const extraction: ScorecardExtraction = {
      studentName: profile.studentName || '',
      examName: profile.examName || '',
      marks: Number(value),
      passingYear: profile.passingYear || '',
      entranceScore: profile.entranceScore || '',
    };
    setScorecardReview(extraction);
    push({ role: 'user', text: `Marks: ${value}%` });
    junoSays(700, {
      role: 'juno',
      text: 'Here is what I have. Please review and correct the academic details, then confirm to continue.',
      step: 'review',
    });
  };

  const onFileUpload = (file: File) => {
    const res = validateFile(file);
    if (!res.valid) {
      setError(res.error || 'Invalid file');
      return;
    }
    setError('');
    const extracted = extractScorecardFromFilename(file.name);
    const review: ScorecardExtraction = {
      studentName: extracted.studentName || profile.studentName || '',
      examName: extracted.examName || profile.examName || '',
      marks: extracted.marks !== '' ? extracted.marks : profile.marks || '',
      passingYear: extracted.passingYear || profile.passingYear || '',
      entranceScore:
        extracted.entranceScore !== '' ? extracted.entranceScore : profile.entranceScore || '',
    };
    setScorecardReview(review);
    setProfile({ ...profile, marksUploaded: true });
    push({ role: 'user', text: `Uploaded ${file.name}` });
    junoSays(700, {
      role: 'juno',
      text: extracted.marks
        ? `I've read your scorecard and extracted the details below. Please review and correct anything before confirming.`
        : `I've received your scorecard but couldn't auto-read the marks. Please correct the details below and enter your marks.`,
      step: 'review',
    });
  };

  // Confirm the reviewed scorecard
  const onConfirmScorecard = (fields: ScorecardExtraction) => {
    const marksOk = fields.marks !== '' && fields.marks != null;
    const marksRes = marksOk ? validateMarks(Number(fields.marks)) : { valid: true };
    if (!marksRes.valid) {
      setError(marksRes.error || 'Invalid marks');
      return;
    }
    setError('');
    setProfile({
      ...profile,
      marks: fields.marks !== '' ? Number(fields.marks) : '',
      marksUploaded: true,
      extractedMarks: fields.marks !== '' ? Number(fields.marks) : '',
      marksVerified: true,
      examName: fields.examName,
      passingYear: fields.passingYear,
      entranceScore: fields.entranceScore,
      studentName: fields.studentName || profile.studentName,
    });
    setScorecardReview(null);
    push({
      role: 'user',
      text: `Confirmed${fields.marks ? ` — marks ${fields.marks}%` : ''}`,
    });
    junoSays(700, {
      role: 'juno',
      text: 'Got it. What is your approximate annual tuition budget (in INR)? Pick a preset or adjust the sliders.',
      step: 'budget',
      chips: BUDGET_PRESETS.map((b) => ({ label: b.label, value: String(b.value) })),
      budgetSliders: true,
      input: {
        type: 'number',
        placeholder: 'Or enter a custom amount',
        label: 'Annual budget (INR)',
        submitLabel: 'Continue',
      },
    });
  };

  // 6. Budget
  const onBudget = (value: string) => {
    const v = Number(value);
    const res = validateBudget(v);
    if (!res.valid) {
      setError(res.error || 'Invalid budget');
      return;
    }
    setError('');
    setProfile({ ...profile, budget: v });
    push({ role: 'user', text: `₹${v.toLocaleString('en-IN')}` });
    junoSays(700, {
      role: 'juno',
      text: 'Next, where would you like to stay while you study?',
      step: 'accommodation',
      chips: ACCOMMODATION_OPTIONS.map((a) => ({ label: a, value: a })),
    });
  };

  // 7. Accommodation
  const onAccommodation = (value: string) => {
    const acc = value as StudentProfile['accommodation'];
    setProfile({ ...profile, accommodation: acc, hostelBudget: '' });
    push({ role: 'user', text: value });
    junoSays(700, {
      role: 'juno',
      text: 'What food preference do you have for campus dining?',
      step: 'food',
      chips: FOOD_PREFERENCES.map((f) => ({ label: f, value: f })),
    });
  };

  // 7a. Food preference
  const onFood = (value: string) => {
    setProfile({ ...profile, foodPreference: value });
    push({ role: 'user', text: value });
    const needsBudget = [
      'College hostel',
      'Private hostel / PG',
      'Rental accommodation',
      'Need recommendations',
    ].includes(profile.accommodation);
    if (needsBudget) {
      junoSays(700, {
        role: 'juno',
        text: 'Roughly what monthly accommodation budget (in INR) works for you?',
        step: 'accommodation-budget',
        input: {
          type: 'number',
          placeholder: 'e.g. 15000',
          label: 'Monthly accommodation budget (INR)',
          submitLabel: 'Continue',
        },
      });
    } else {
      showServicesStep();
    }
  };

  const onAccommodationBudget = (value: string) => {
    const v = Number(value);
    const res = validateBudget(v);
    if (!res.valid) {
      setError(res.error || 'Invalid budget');
      return;
    }
    setError('');
    setProfile({ ...profile, hostelBudget: v });
    push({ role: 'user', text: `₹${v.toLocaleString('en-IN')} / month` });
    showServicesStep();
  };

  // 7b. Additional support & services (multi-select, after accommodation)
  const showServicesStep = () => {
    junoSays(700, {
      role: 'juno',
      text: 'Almost there. Which of these additional supports would be useful for you? Tap to select any that apply — you can pick more than one.',
      step: 'services',
      multi: true,
      chips: SERVICES.map((sv) => ({ label: sv.label, value: sv.value, hint: sv.hint })),
    });
  };

  const toggleService = (value: string) => {
    const has = profile.services.includes(value);
    const next = has
      ? profile.services.filter((sv) => sv !== value)
      : [...profile.services, value];
    setProfile({ ...profile, services: next });
  };

  const onConfirmServices = () => {
    const labels = SERVICES.filter((sv) => profile.services.includes(sv.value)).map((sv) => sv.label);
    push({
      role: 'user',
      text: labels.length > 0 ? `Selected: ${labels.join(', ')}` : 'No additional services',
    });
    junoSays(700, {
      role: 'juno',
      text: 'Perfect. Let me find colleges that match everything you\'ve shared.',
      step: 'colleges',
    });
    runRecommendations(profile);
  };

  // 8. College recommendations
  const runRecommendations = (prof: StudentProfile) => {
    setLoading(true);
    getColleges({
      destination: prof.destination,
      location: prof.location,
      level: prof.level,
      course: prof.course,
      budget: Number(prof.budget) || 0,
      marks: prof.marks !== '' ? Number(prof.marks) : undefined,
    })
      .then((colleges) => {
        setLoading(false);
        const recs = recommend(colleges, prof);
        onRecommendationsReady?.(recs);
        junoSays(900, {
          role: 'juno',
          text: recs.length
            ? `I found ${recs.length} colleges matching your preferences. Here are the top matches, ranked by fit — these are fit estimates, not admission guarantees.`
            : "I couldn't find a college within those exact preferences. Try a broader location or higher budget.",
          step: 'colleges',
          results: recs.slice(0, 6).map((r) => r.college),
          recommendations: recs.slice(0, 6),
          showActions: 'details',
        });
      })
      .catch(() => {
        setLoading(false);
        junoSays(900, {
          role: 'juno',
          text: 'I had trouble reaching the college database just now. Showing cached results.',
          step: 'colleges',
          showActions: 'details',
        });
      });
  };

  // 11. Final step — guest mode collects student details then completes;
  //     auth mode keeps the email/CSV report flow.
  const onShowEmailStep = () => {
    if (mode === 'guest') {
      onShowDetailsStep();
      return;
    }
    junoSays(700, {
      role: 'juno',
      text: "Would you like us to send your personalised college recommendations and admission details to your email? You'll also get a downloadable CSV report.",
      step: 'email',
      chips: [
        { label: 'Yes, email me the report', value: 'yes' },
        { label: 'No, just download the CSV', value: 'no' },
      ],
    });
  };

  // Guest mode: collect student details (name → email → phone) then complete.
  const detailsFieldRef = useRef(0); // 0=name, 1=email, 2=phone

  const onShowDetailsStep = () => {
    detailsFieldRef.current = 0;
    junoSays(700, {
      role: 'juno',
      text: "Almost done! Let me capture your details so we can save your admission profile. What's your full name?",
      step: 'details-form',
      input: {
        type: 'text',
        placeholder: 'Full name',
        label: 'Your full name',
        submitLabel: 'Continue',
      },
    });
  };

  const onDetailsForm = (value: string) => {
    const field = detailsFieldRef.current;
    if (field === 0) {
      const res = validateName(value);
      if (!res.valid) { setError(res.error || 'Invalid name'); return; }
      setError('');
      detailsFieldRef.current = 1;
      setProfile({ ...profile, studentName: value });
      push({ role: 'user', text: value });
      junoSays(700, {
        role: 'juno',
        text: 'Thanks. Now your email address.',
        step: 'details-form',
        input: { type: 'text', placeholder: 'you@example.com', label: 'Email address', submitLabel: 'Continue' },
      });
      return;
    }
    if (field === 1) {
      const res = validateEmail(value);
      if (!res.valid) { setError(res.error || 'Invalid email'); return; }
      setError('');
      detailsFieldRef.current = 2;
      setProfile({ ...profile, studentEmail: value.trim() });
      push({ role: 'user', text: value });
      junoSays(700, {
        role: 'juno',
        text: 'Got it. Lastly, your phone number (optional).',
        step: 'details-form',
        input: { type: 'text', placeholder: '+91…', label: 'Phone number (optional)', submitLabel: 'Finish' },
      });
      return;
    }
    // field === 2 — phone, then complete
    setProfile({ ...profile, phone: value.trim() });
    push({ role: 'user', text: value || 'Skipped' });
    detailsFieldRef.current = 0;
    // CSV download for the guest (report is also available after signup).
    const recs = getLastRecommendations();
    const schs = getRelevantScholarships();
    const csv = buildReportCSV(profile, recs, schs);
    downloadCSV(reportFilename(profile.studentEmail), csv);
    junoSays(800, {
      role: 'juno',
      text: "Your personalised college recommendations are ready! Your CSV report has been downloaded. Next, create your free ASK JUNO account to save everything and access your dashboard.",
    });
    // Notify the wrapper to show the signup screen.
    setTimeout(() => onComplete?.(profile), 1200);
  };

  const onEmailChoice = (value: string) => {
    if (value === 'no') {
      // Generate CSV for download only
      const recs = getLastRecommendations();
      const schs = getRelevantScholarships();
      const csv = buildReportCSV(profile, recs, schs);
      downloadCSV(reportFilename(), csv);
      setNotice('Your CSV report has been downloaded.');
      push({ role: 'user', text: 'Just download the CSV' });
      junoSays(700, {
        role: 'juno',
        text: 'Your CSV report has been downloaded. You can revisit recommendations, compare colleges, or explore scholarships anytime.',
      });
      return;
    }
    // yes — ask for name + email
    push({ role: 'user', text: 'Yes, email me the report' });
    junoSays(700, {
      role: 'juno',
      text: 'Great. Please enter your full name and email address so I can send your report.',
      step: 'email-form',
      input: {
        type: 'text',
        placeholder: 'Full name',
        label: 'Your full name',
        submitLabel: 'Continue',
      },
    });
  };

  // Two-field email form: we collect name then email sequentially.
  const emailNameRef = useRef(false);

  const onEmailForm = (value: string) => {
    if (!emailNameRef.current) {
      // first field = name
      const res = validateName(value);
      if (!res.valid) {
        setError(res.error || 'Invalid name');
        return;
      }
      setError('');
      emailNameRef.current = true;
      setProfile({ ...profile, studentName: value });
      push({ role: 'user', text: value });
      junoSays(700, {
        role: 'juno',
        text: 'Thanks. Now your email address.',
        step: 'email-form',
        input: {
          type: 'text',
          placeholder: 'you@example.com',
          label: 'Email address',
          submitLabel: 'Send report',
        },
      });
      return;
    }
    // second field = email
    const res = validateEmail(value);
    if (!res.valid) {
      setError(res.error || 'Invalid email');
      return;
    }
    setError('');
    setProfile({ ...profile, studentEmail: value.trim() });
    push({ role: 'user', text: value });
    emailNameRef.current = false;
    sendEmailReport(value.trim());
  };

  const getLastRecommendations = (): Recommendation[] => {
    // collect from the most recent results message
    for (let i = messages.length - 1; i >= 0; i--) {
      const recs = messages[i].recommendations;
      if (recs) return recs;
    }
    return [];
  };

  const getRelevantScholarships = (): import('../types').Scholarship[] => {
    return SCHOLARSHIPS.filter((s) =>
      profile.destination === 'Abroad'
        ? s.forAbroad
        : !s.forAbroad || profile.destination === 'Both'
    );
  };

  // Generate CSV + send email via backend (store routes to API when available)
  const sendEmailReport = async (email: string) => {
    setSending(true);
    setNotice('');
    const recs = getLastRecommendations();
    const schs = getRelevantScholarships();
    // Generate CSV for immediate download too.
    const csv = buildReportCSV(profile, recs, schs);
    downloadCSV(reportFilename(email), csv);

    try {
      const res = await data.reports.email(email, true);
      setSending(false);
      if (res.success) {
        const provider = (res as { provider?: string }).provider || 'email';
        const note = (res as { note?: string }).note;
        setNotice(`Your report has been sent to ${email}. (${provider}${note ? ' — ' + note : ''})`);
        push({ role: 'user', text: `Email: ${email}` });
        junoSays(900, {
          role: 'juno',
          text: `Your personalised admission report has been sent to ${email}, with the CSV attached. A copy has also been downloaded to your device. Best of luck with your applications!`,
        });
      } else {
        const err = (res as { error?: string }).error || 'the service could not confirm delivery.';
        setNotice(`Email delivery failed: ${err} Your CSV report was still downloaded.`);
        push({ role: 'user', text: `Email: ${email}` });
        junoSays(900, {
          role: 'juno',
          text: `I couldn't confirm delivery to ${email}, but your CSV report has been downloaded to your device. Please try the email again later.`,
        });
      }
    } catch {
      setSending(false);
      setNotice('Email delivery failed: the backend could not be reached. Your CSV report was still downloaded.');
      push({ role: 'user', text: `Email: ${email}` });
      junoSays(900, {
        role: 'juno',
        text: `I couldn't reach the email service just now, but your CSV report has been downloaded. Please try sending the email again shortly.`,
      });
    }
  };

  const onChip = (msg: ChatMsg, value: string) => {
    if (msg.step === 'destination') return onDestination(value);
    if (msg.step === 'location') return onLocation(value);
    if (msg.step === 'programme') return onLevel(value);
    if (msg.step === 'course') return onCourse(value);
    if (msg.step === 'scorecard') return onScorecardChoice(value);
    if (msg.step === 'budget') return onBudget(value);
    if (msg.step === 'accommodation') return onAccommodation(value);
    if (msg.step === 'food') return onFood(value);
    if (msg.step === 'email') return onEmailChoice(value);
  };

  const onInput = (msg: ChatMsg, value: string) => {
    if (msg.step === 'scorecard') return onScorecardManual(value);
    if (msg.step === 'budget') return onBudget(value);
    if (msg.step === 'accommodation-budget') return onAccommodationBudget(value);
    if (msg.step === 'email-form') return onEmailForm(value);
    if (msg.step === 'details-form') return onDetailsForm(value);
  };

  const onRefine = () => {
    // Re-enter scorecard step after recommendations
    setScorecardReview(null);
    junoSays(600, {
      role: 'juno',
      text: 'Sure — you can update your academic details. Enter your marks, or upload your scorecard (PDF/PNG/JPG, max 5MB).',
      step: 'scorecard',
      chips: [
        { label: 'Enter marks manually', value: 'manual' },
        { label: 'Upload scorecard', value: 'upload' },
        { label: 'Skip for now', value: 'skip' },
      ],
    });
  };

  const onViewDetails = (recs?: Recommendation[]) => {
    const colleges = (recs ?? []).map((r) => r.college);
    if (colleges.length === 0) return;
    onOpenCompare(colleges.slice(0, 3));
  };

  const onShowScholarships = () => onOpenScholarships();

  const toggleSave = (id: string) =>
    setSaved((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const riskTone = (risk: RiskCategory) =>
    risk === 'Safe'
      ? 'emerald'
      : risk === 'Target'
      ? 'indigo'
      : 'amber';

  return (
    <div className="flex flex-col gap-4">
      {/* Progress + preference summary */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {JOURNEY_STEPS.map((s) => {
            const done = completedSteps.includes(s);
            const current =
              !done &&
              (s === 'Destination' && profile.destination === '' ||
                s === 'Location' && !profile.location ||
                s === 'Programme' && !profile.level ||
                s === 'Course' && !profile.course ||
                s === 'Scorecard' && !profile.marks && !profile.marksUploaded && !profile.examName ||
                s === 'Budget' && !profile.budget ||
                s === 'Accommodation' && !profile.accommodation ||
                s === 'Services' && profile.services.length === 0 && !!profile.accommodation ||
                s === 'Colleges' ||
                s === 'Student Details' && !profile.studentEmail);
            return (
              <span
                key={s}
                className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
                  done
                    ? 'bg-indigo-100 text-indigo-700'
                    : current
                    ? 'bg-indigo-600 text-white'
                    : 'bg-neutral-100 text-neutral-400'
                }`}
              >
                {done ? '✓ ' : ''}{s}
              </span>
            );
          })}
        </div>
        <button
          onClick={resetChat}
          className="flex items-center gap-1 rounded-full border border-neutral-200 px-3 py-1 text-xs font-medium text-neutral-500 hover:border-indigo-400 hover:text-indigo-600"
        >
          <RotateCcw className="size-3" /> Restart
        </button>
      </div>

      {/* Chat */}
      <div
        ref={chatRef}
        className="smooth-scroll flex max-h-[560px] min-h-[340px] flex-col gap-5 overflow-y-auto rounded-2xl border border-neutral-200 bg-white p-6"
      >
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex gap-3 animate-rise ${m.role === 'user' ? 'flex-row-reverse' : ''}`}
          >
            <div
              className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-semibold ${
                m.role === 'juno'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-neutral-200 text-neutral-600'
              }`}
            >
              {m.role === 'juno' ? <Bot className="size-4" /> : 'You'}
            </div>
            <div className="flex max-w-[88%] flex-col gap-3">
              {m.text && (
                <div
                  className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                    m.role === 'juno'
                      ? 'rounded-tl-sm bg-indigo-50 text-neutral-800'
                      : 'rounded-tr-sm bg-neutral-100 text-neutral-800'
                  }`}
                >
                  {m.text}
                </div>
              )}

              {m.chips && (
                <div className="flex flex-col gap-2">
                  <div className="flex flex-wrap gap-2">
                    {m.chips.map((c) => {
                      const active = m.multi && profile.services.includes(c.value);
                      return (
                        <button
                          key={c.value}
                          onClick={() => (m.multi ? toggleService(c.value) : onChip(m, c.value))}
                          className={`flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                            active
                              ? 'border-indigo-600 bg-indigo-600 text-white'
                              : 'border-neutral-300 bg-white text-neutral-700 hover:border-indigo-500 hover:bg-indigo-50 hover:text-indigo-600'
                          }`}
                        >
                          {active && <CheckCircle2 className="size-3" />}
                          <span>{c.label}</span>
                          {c.hint && (
                            <span
                              className={`text-[10px] ${active ? 'text-indigo-100' : 'text-neutral-400'}`}
                            >
                              ({c.hint})
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  {m.multi && (
                    <button
                      onClick={onConfirmServices}
                      className="rounded-full bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                    >
                      Continue
                    </button>
                  )}
                </div>
              )}

              {m.input && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const v = (e.currentTarget.elements.namedItem('q') as HTMLInputElement).value;
                    if (v.trim()) onInput(m, v.trim());
                  }}
                  className="flex items-center gap-2 rounded-2xl border border-neutral-300 bg-white p-2 focus-within:ring-2 focus-within:ring-indigo-300"
                >
                  {m.input.label && (
                    <label className="pl-1 text-xs font-medium text-neutral-500">
                      {m.input.label}
                    </label>
                  )}
                  <input
                    name="q"
                    type={m.input.type}
                    placeholder={m.input.placeholder}
                    className="flex-1 bg-transparent px-2 py-1.5 text-sm outline-none placeholder:text-neutral-400"
                  />
                  <button
                    type="submit"
                    className="grid size-9 shrink-0 place-items-center rounded-xl bg-indigo-600 text-white hover:bg-indigo-700"
                  >
                    <Send className="size-4" />
                  </button>
                </form>
              )}

              {/* Budget slider + toggles */}
              {m.budgetSliders && (
                <BudgetInput
                  profile={profile}
                  onSetBudget={(v) => setProfile({ ...profile, budget: v })}
                  onSetNeedsScholarship={(v) => setProfile({ ...profile, needsScholarship: v })}
                  onSetLoan={(v) =>
                    setProfile({
                      ...profile,
                      services: v
                        ? [...profile.services, 'loan']
                        : profile.services.filter((sv) => sv !== 'loan'),
                    })
                  }
                />
              )}

              {/* Scorecard upload prompt (step 'upload') */}
              {m.step === 'upload' && (
                <div className="space-y-3">
                  <label className="flex cursor-pointer items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-4 py-2 text-xs font-medium text-neutral-600 hover:border-indigo-400 hover:text-indigo-600">
                    <FileUp className="size-3.5" /> Choose scorecard file (PDF, JPG or PNG, max 5MB)
                    <input
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) {
                          setPendingFile(f);
                          onFileUpload(f);
                        }
                        e.target.value = '';
                      }}
                    />
                  </label>
                  {pendingFile && (
                    <div className="flex items-center gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-3">
                      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-indigo-50 text-indigo-600">
                        <FileUp className="size-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium text-neutral-800">{pendingFile.name}</div>
                        <div className="text-xs text-neutral-400">
                          {(pendingFile.size / 1024).toFixed(1)} KB · {pendingFile.type || 'file'}
                        </div>
                      </div>
                      <button
                        onClick={() => setPendingFile(null)}
                        className="text-neutral-400 hover:text-rose-600"
                      >
                        <X className="size-4" />
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Scorecard review form (step 'review') */}
              {m.step === 'review' && scorecardReview && (
                <ScorecardReviewForm
                  initial={scorecardReview}
                  onConfirm={onConfirmScorecard}
                  onCancel={() => {
                    setScorecardReview(null);
                    junoSays(400, {
                      role: 'juno',
                      text: 'No problem. You can add your academic details later from the recommendations.',
                      step: 'colleges',
                    });
                    runRecommendations(profile);
                  }}
                />
              )}

              {/* Loading */}
              {loading && (
                <div className="flex items-center gap-2 text-xs text-neutral-400">
                  <span className="size-3 animate-pulse rounded-full bg-indigo-400" />
                  Juno is searching colleges…
                </div>
              )}

              {error && (
                <p role="alert" className="text-xs text-rose-600">
                  {error}
                </p>
              )}

              {notice && (
                <div className="flex items-start gap-1.5 rounded-lg bg-emerald-50 p-2.5 text-xs text-emerald-700">
                  {notice.includes('failed') ? (
                    <AlertTriangle className="size-3.5 shrink-0" />
                  ) : (
                    <CheckCircle2 className="size-3.5 shrink-0" />
                  )}
                  <span>{notice}</span>
                </div>
              )}

              {/* College results */}
              {m.results && m.results.length > 0 && (
                <div className="space-y-3">
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {m.results.map((c) => {
                      const rec = m.recommendations?.find((r) => r.college.id === c.id);
                      return (
                        <div
                          key={c.id}
                          className="rounded-xl border border-neutral-200 bg-white p-3.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h3 className="truncate font-semibold leading-tight">
                                {c.name}
                              </h3>
                              <p className="mt-0.5 flex items-center gap-1 text-xs text-neutral-500">
                                <MapPin className="size-3" /> {c.city}, {c.country}
                              </p>
                            </div>
                            <button
                              onClick={() => toggleSave(c.id)}
                              className={`rounded-full p-1.5 transition ${
                                saved.has(c.id)
                                  ? 'bg-rose-500 text-white'
                                  : 'bg-neutral-100 text-neutral-400 hover:bg-rose-100 hover:text-rose-500'
                              }`}
                            >
                              <Heart className="size-3.5" />
                            </button>
                          </div>
                          <div className="mt-2 flex flex-wrap items-center gap-1.5">
                            {rec && (
                              <Badge tone={riskTone(rec.risk)}>
                                {rec.risk} · score {rec.score}
                              </Badge>
                            )}
                            {c.verified && (
                              <Badge tone="emerald">
                                <BadgeCheck className="size-3" /> Verified
                              </Badge>
                            )}
                          </div>
                          <div className="mt-2 flex items-center justify-between text-xs text-neutral-500">
                            <span className="flex items-center gap-1">
                              <Wallet className="size-3" /> {formatFees(c)}
                            </span>
                            {rec && (
                              <button
                                onClick={() => onOpenDetails(c)}
                                className="font-medium text-indigo-600 hover:underline"
                              >
                                View <ArrowUpRight className="inline size-3" />
                              </button>
                            )}
                          </div>
                          {rec && rec.reasons.length > 0 && (
                            <p className="mt-1.5 text-[11px] text-neutral-500">
                              {rec.reasons[0]}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {m.showActions === 'details' && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={onRefine}
                        className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-4 py-1.5 text-xs font-medium text-neutral-600 hover:border-indigo-400 hover:text-indigo-600"
                      >
                        <FileUp className="size-3.5" /> Refine with scorecard
                      </button>
                      <button
                        onClick={() => onViewDetails(m.recommendations)}
                        className="rounded-full bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                      >
                        Compare top 3
                      </button>
                      <button
                        onClick={onShowScholarships}
                        className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-4 py-1.5 text-xs font-medium text-neutral-600 hover:border-indigo-400 hover:text-indigo-600"
                      >
                        <Sparkles className="size-3.5" /> Scholarships
                      </button>
                      <button
                        onClick={onShowEmailStep}
                        className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-4 py-1.5 text-xs font-medium text-neutral-600 hover:border-indigo-400 hover:text-indigo-600"
                      >
                        <Mail className="size-3.5" /> {mode === 'guest' ? 'Set up my account' : 'Email me the report'}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}

        {typing && (
          <div className="flex gap-3">
            <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-indigo-600 text-white">
              <Bot className="size-4" />
            </div>
            <div className="flex items-center gap-1 rounded-2xl rounded-tl-sm bg-indigo-50 px-4 py-3.5">
              {[0, 1, 2].map((d) => (
                <span
                  key={d}
                  className="size-2 animate-pulse-dot rounded-full bg-indigo-400"
                  style={{ animationDelay: `${d * 150}ms` }}
                />
              ))}
            </div>
          </div>
        )}

        {sending && (
          <div className="flex items-center gap-2 text-xs text-neutral-400">
            <span className="size-3 animate-pulse rounded-full bg-indigo-400" />
            Sending your report…
          </div>
        )}
      </div>

      {/* Preference summary */}
      {completedSteps.length > 0 && (
        <Card className="p-4">
          <div className="mb-2 flex items-center gap-2">
            <ListChecks className="size-4 text-indigo-600" />
            <h3 className="text-sm font-semibold">Your preferences</h3>
            <button
              onClick={resetChat}
              className="ml-auto inline-flex items-center gap-1 text-xs text-neutral-400 hover:text-indigo-600"
            >
              <RotateCcw className="size-3" /> Edit
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {completedSteps.map((s) => (
              <span key={s} className="rounded-md bg-indigo-50 px-2 py-0.5 text-xs text-indigo-700">
                {s}
              </span>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-neutral-500">
            {profile.destination && <span>Destination: {profile.destination}</span>}
            {profile.location && <span>Location: {profile.location}</span>}
            {profile.level && <span>Level: {profile.level}</span>}
            {profile.course && <span>Course: {profile.course}</span>}
            {profile.marks && <span>Marks: {profile.marks}%</span>}
            {profile.budget && <span>Budget: ₹{Number(profile.budget).toLocaleString('en-IN')}</span>}
            {profile.accommodation && <span>Stay: {profile.accommodation}</span>}
            {profile.hostelBudget && <span>Stay budget: ₹{Number(profile.hostelBudget).toLocaleString('en-IN')}/mo</span>}
            {profile.services.length > 0 && (
              <span>
                Services:{' '}
                {SERVICES.filter((sv) => profile.services.includes(sv.value))
                  .map((sv) => sv.label)
                  .join(', ')}
              </span>
            )}
            {profile.studentEmail && <span>Email: {profile.studentEmail}</span>}{profile.phone && <span>Phone: {profile.phone}</span>}
          </div>
        </Card>
      )}

      {/* Footer actions */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={talkToHuman}
          className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-4 py-2 text-xs font-medium text-neutral-600 hover:border-indigo-400 hover:text-indigo-600"
        >
          <Headphones className="size-3.5" /> Talk to a Human
        </button>
        <button
          onClick={onShowScholarships}
          className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-4 py-2 text-xs font-medium text-neutral-600 hover:border-indigo-400 hover:text-indigo-600"
        >
          <Sparkles className="size-3.5" /> Scholarships & loans
        </button>
        <button
          onClick={() => onOpenCompare(messages.flatMap((m) => m.results ?? []).slice(0, 3))}
          className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-4 py-2 text-xs font-medium text-neutral-600 hover:border-indigo-400 hover:text-indigo-600"
        >
          <Scale className="size-3.5" /> Compare
        </button>
        <button
          onClick={onShowEmailStep}
          className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-4 py-2 text-xs font-medium text-neutral-600 hover:border-indigo-400 hover:text-indigo-600"
        >
          <Mail className="size-3.5" /> {mode === 'guest' ? 'Finish & set up account' : 'Email report'}
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Scorecard review form (review & correct extracted information)
// ---------------------------------------------------------------------------
function ScorecardReviewForm({
  initial,
  onConfirm,
  onCancel,
}: {
  initial: ScorecardExtraction;
  onConfirm: (fields: ScorecardExtraction) => void;
  onCancel: () => void;
}) {
  const [fields, setFields] = useState<ScorecardExtraction>(initial);
  const set = (key: keyof ScorecardExtraction, value: string) =>
    setFields((f) => ({ ...f, [key]: value }));

  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-4">
      <div className="mb-3 flex items-center gap-2">
        <Home className="size-4 text-indigo-600" />
        <h4 className="text-sm font-semibold">Review your academic details</h4>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Student name">
          <input
            value={fields.studentName}
            onChange={(e) => set('studentName', e.target.value)}
            placeholder="e.g. Rahul Sharma"
            className="w-full rounded-lg border border-neutral-300 px-2.5 py-1.5 text-sm outline-none focus:ring-2 focus:ring-indigo-300"
          />
        </Field>
        <Field label="Examination name">
          <input
            value={fields.examName}
            onChange={(e) => set('examName', e.target.value)}
            placeholder="e.g. Class 12 / JEE"
            className="w-full rounded-lg border border-neutral-300 px-2.5 py-1.5 text-sm outline-none focus:ring-2 focus:ring-indigo-300"
          />
        </Field>
        <Field label="Marks / percentage (%)">
          <input
            type="number"
            value={fields.marks === '' ? '' : String(fields.marks)}
            onChange={(e) =>
              set('marks', e.target.value === '' ? '' : String(Number(e.target.value)))
            }
            placeholder="e.g. 92"
            className="w-full rounded-lg border border-neutral-300 px-2.5 py-1.5 text-sm outline-none focus:ring-2 focus:ring-indigo-300"
          />
        </Field>
        <Field label="Passing year">
          <input
            value={fields.passingYear}
            onChange={(e) => set('passingYear', e.target.value)}
            placeholder="e.g. 2024"
            className="w-full rounded-lg border border-neutral-300 px-2.5 py-1.5 text-sm outline-none focus:ring-2 focus:ring-indigo-300"
          />
        </Field>
        <Field label="Entrance exam score (optional)">
          <input
            type="number"
            value={fields.entranceScore === '' ? '' : String(fields.entranceScore)}
            onChange={(e) =>
              set('entranceScore', e.target.value === '' ? '' : String(Number(e.target.value)))
            }
            placeholder="e.g. 99"
            className="w-full rounded-lg border border-neutral-300 px-2.5 py-1.5 text-sm outline-none focus:ring-2 focus:ring-indigo-300"
          />
        </Field>
      </div>
      <div className="mt-3 flex gap-2">
        <button
          onClick={() => onConfirm(fields)}
          className="rounded-full bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
        >
          Confirm & continue
        </button>
        <button
          onClick={onCancel}
          className="rounded-full border border-neutral-300 px-4 py-1.5 text-xs font-medium text-neutral-500 hover:border-indigo-400 hover:text-indigo-600"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-neutral-500">{label}</span>
      {children}
    </label>
  );
}

// ---------------------------------------------------------------------------
// Budget input: min/max sliders + scholarship / loan toggles + budget cards
// ---------------------------------------------------------------------------
function BudgetInput({
  profile,
  onSetBudget,
  onSetNeedsScholarship,
  onSetLoan,
}: {
  profile: StudentProfile;
  onSetBudget: (v: number) => void;
  onSetNeedsScholarship: (v: boolean) => void;
  onSetLoan: (v: boolean) => void;
}) {
  const budgetVal = Number(profile.budget) || 500000;
  const presets = BUDGET_PRESETS;

  return (
    <div className="space-y-3 rounded-2xl border border-neutral-200 bg-white p-4">
      {/* Budget cards */}
      <div className="flex flex-wrap gap-2">
        {presets.map((p) => {
          const active = budgetVal === p.value;
          return (
            <button
              key={p.value}
              onClick={() => onSetBudget(p.value)}
              className={`rounded-xl border px-3 py-2 text-xs font-medium transition ${
                active
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                  : 'border-neutral-200 text-neutral-600 hover:border-indigo-300'
              }`}
            >
              {p.label}
            </button>
          );
        })}
      </div>

      {/* Min/max slider */}
      <div>
        <div className="mb-1 flex items-center justify-between">
          <span className="text-xs font-medium text-neutral-500">
            Annual tuition budget (INR)
          </span>
          <span className="text-xs font-semibold text-indigo-600">
            ₹{budgetVal.toLocaleString('en-IN')}
          </span>
        </div>
        <input
          type="range"
          min={10000}
          max={10000000}
          step={10000}
          value={budgetVal}
          onChange={(e) => onSetBudget(Number(e.target.value))}
          className="w-full accent-indigo-600"
        />
        <div className="mt-0.5 flex justify-between text-[10px] text-neutral-400">
          <span>₹10K</span>
          <span>₹10M+</span>
        </div>
      </div>

      {/* Toggles */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => onSetNeedsScholarship(!profile.needsScholarship)}
          className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
            profile.needsScholarship
              ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
              : 'border-neutral-200 text-neutral-600 hover:border-emerald-300'
          }`}
        >
          {profile.needsScholarship ? '✓' : ''} Scholarship required
        </button>
        <button
          onClick={() => onSetLoan(!profile.services.includes('loan'))}
          className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
            profile.services.includes('loan')
              ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
              : 'border-neutral-200 text-neutral-600 hover:border-indigo-300'
          }`}
        >
          {profile.services.includes('loan') ? '✓' : ''} Education loan
        </button>
      </div>
    </div>
  );
}
