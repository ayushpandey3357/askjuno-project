// ============================================================================
// ASK JUNO — hybrid data store
// ============================================================================
//
// Single data layer for the whole frontend. When a backend is enabled
// (`VITE_USE_BACKEND=true` in env, or the `/api/health` check succeeds), every
// method delegates to the real REST API via the `api` client. When no backend
// is available, the same methods run fully client-side against localStorage +
// the mock catalog in `data.ts` — so the app is a complete, demonstrable
// frontend with zero infrastructure, exactly as the spec requires.
//
// Components import `data` from here instead of `api` directly. The nested
// method names and return shapes mirror `api` so the call sites are identical.
// ============================================================================

import { api, setToken, type AuthResult, type AuthUser } from './api';
import { COLLEGES, SCHOLARSHIPS, LOANS } from '../data';
import { recommend } from './recommender';
import {
  type College,
  type Recommendation,
  type Scholarship,
  type Loan,
  type StudentProfile,
} from '../types';
import { buildReportCSV, reportFilename } from './report';

// --------------------------------------------------------------------------
// Backend availability
// --------------------------------------------------------------------------
let backendAvailable: boolean | null = null;

/**
 * Determine whether a backend is reachable. Honours `VITE_USE_BACKEND` if set
 * (default "false" → pure frontend), otherwise probes `/api/health`.
 */
async function detectBackend(): Promise<boolean> {
  if (backendAvailable !== null) return backendAvailable;
  const flag = import.meta.env.VITE_USE_BACKEND;
  if (flag === 'true') {
    backendAvailable = true;
    return true;
  }
  if (flag === 'false') {
    backendAvailable = false;
    return false;
  }
  // Not explicitly set — probe the health endpoint (short timeout).
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 1500);
    const res = await fetch('/api/health', { signal: ctrl.signal });
    clearTimeout(t);
    backendAvailable = res.ok;
  } catch {
    backendAvailable = false;
  }
  return backendAvailable;
}

export function isBackendAvailable(): boolean {
  return backendAvailable === true;
}

// --------------------------------------------------------------------------
// localStorage helpers
// --------------------------------------------------------------------------
const K = {
  user: 'askjuno_user',
  users: 'askjuno_users',
  session: 'askjuno_guest_session',
  profile: 'askjuno_profile',
  prefs: 'askjuno_prefs',
  progress: 'askjuno_progress',
  saved: 'askjuno_saved_colleges',
  recs: 'askjuno_recommendations',
  compare: 'askjuno_compare',
  tracked: 'askjuno_tracked_scholarships',
  applications: 'askjuno_applications',
  documents: 'askjuno_documents',
  reports: 'askjuno_reports',
  activity: 'askjuno_activity',
};

function ls<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function lsSet(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* quota */ }
}
function uid(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

// Default empty profile for standalone (no-data) cases.
function emptyProfile(): StudentProfile {
  return {
    destination: '', location: '', level: '', course: '',
    budget: '', budgetCurrency: 'INR', totalBudget: '', hostelBudget: '',
    needsScholarship: false, marks: '', marksUploaded: false,
    extractedMarks: '', marksVerified: false,
    accommodation: '', parentJourney: false, foodPreference: '',
    examName: '', highestQualification: '', examinationName: '',
    passingYear: '', entranceExam: '', entranceScore: '',
    studentName: '', studentEmail: '', phone: '',
    services: [],
  } as unknown as StudentProfile;
}

// --------------------------------------------------------------------------
// local user accounts (mock auth)
// --------------------------------------------------------------------------
interface LocalUser {
  id: string;
  fullName: string;
  email: string;
  password: string; // demo only — never do this in real auth
  createdAt: string;
}

function getUsers(): LocalUser[] {
  return ls<LocalUser[]>(K.users, []);
}
function saveUsers(users: LocalUser[]) {
  lsSet(K.users, users);
}

function localAuth(email: string, password: string): AuthResult {
  const users = getUsers();
  const user = users.find((u) => u.email === email);
  if (!user || user.password !== password) {
    return { success: false, error: 'Invalid email or password.' };
  }
  return { success: true, token: `local-${user.id}`, user: toAuthUser(user) };
}

function toAuthUser(u: LocalUser): AuthUser {
  return {
    id: u.id,
    fullName: u.fullName,
    email: u.email,
    profileImage: null,
    isVerified: true,
    createdAt: u.createdAt,
  };
}

function recordActivity(text: string) {
  const activity = ls<{ text: string; at: string }[]>(K.activity, []);
  activity.unshift({ text, at: new Date().toISOString() });
  lsSet(K.activity, activity.slice(0, 20));
}

// --------------------------------------------------------------------------
// The hybrid `data` object — mirrors `api`'s nested surface exactly.
// --------------------------------------------------------------------------
export const data = {
  // ---- Auth ----
  auth: {
    register: async (body: { fullName: string; email: string; password: string }): Promise<AuthResult> => {
      if (await detectBackend()) {
        const res = await api.auth.register(body);
        if (res.success && res.token) setToken(res.token);
        return res;
      }
      const users = getUsers();
      if (users.some((u) => u.email === body.email)) {
        return { success: false, error: 'An account with this email already exists.' };
      }
      const user: LocalUser = {
        id: uid('u'),
        fullName: body.fullName,
        email: body.email,
        password: body.password,
        createdAt: new Date().toISOString(),
      };
      users.push(user);
      saveUsers(users);
      setToken(`local-${user.id}`);
      lsSet(K.user, toAuthUser(user));
      recordActivity(`Account created for ${body.fullName}`);
      return { success: true, token: `local-${user.id}`, user: toAuthUser(user) };
    },
    login: async (body: { email: string; password: string }): Promise<AuthResult> => {
      if (await detectBackend()) {
        const res = await api.auth.login(body);
        if (res.success && res.token) setToken(res.token);
        return res;
      }
      const res = localAuth(body.email, body.password);
      if (res.success && res.user) {
        lsSet(K.user, res.user);
        recordActivity(`Welcome back, ${res.user.fullName}`);
      }
      return res;
    },
    me: async (): Promise<{ success: boolean; user: AuthUser | null }> => {
      if (await detectBackend()) {
        try {
          return await api.auth.me();
        } catch {
          return { success: false, user: null };
        }
      }
      const user = ls<AuthUser | null>(K.user, null);
      return user ? { success: true, user } : { success: false, user: null };
    },
    logout: () => {
      if (isBackendAvailable()) return api.auth.logout().catch(() => ({ success: true }));
      setToken(null);
      lsSet(K.user, null);
      return Promise.resolve({ success: true });
    },
    forgotPassword: async (email: string) => {
      if (await detectBackend()) {
        return await api.auth.forgotPassword(email);
      }
      return { success: true };
    },
    resetPassword: async (token: string, password: string) => {
      if (await detectBackend()) {
        return await api.auth.resetPassword(token, password);
      }
      return { success: true };
    },
  },

  // ---- Profile / preferences / progress ----
  profile: {
    get: async () => {
      if (await detectBackend()) return api.profile.get();
      return {
        success: true,
        profile: ls<StudentProfile | null>(K.profile, null),
        preferences: ls<Record<string, unknown> | null>(K.prefs, null),
        progress: ls<{ currentStep: string; completedSteps: string; journeyStatus: string } | null>(K.progress, null),
      };
    },
    update: async (body: Record<string, unknown>) => {
      if (await detectBackend()) return api.profile.update(body);
      const profile = { ...(ls<StudentProfile | null>(K.profile, null) || emptyProfile()), ...body };
      lsSet(K.profile, profile);
      recordActivity('Profile updated');
      return { success: true, profile };
    },
    updatePreferences: async (body: Record<string, unknown>) => {
      if (await detectBackend()) return api.profile.updatePreferences(body);
      const prefs = { ...ls<Record<string, unknown> | null>(K.prefs, {}), ...body };
      lsSet(K.prefs, prefs);
      recordActivity('Preferences updated');
      return { success: true, preferences: prefs };
    },
  },

  // ---- Journey ----
  journey: {
    get: async () => {
      if (await detectBackend()) return api.journey.get();
      return {
        success: true,
        progress: ls(K.progress, { currentStep: 'destination', completedSteps: '', journeyStatus: 'in_progress' }),
        preferences: ls<Record<string, unknown> | null>(K.prefs, null),
        profile: ls<StudentProfile | null>(K.profile, null),
        steps: ['destination', 'location', 'level', 'course', 'scorecard', 'budget', 'accommodation', 'services'],
      };
    },
    save: async (body: { currentStep: string; completedSteps: string; journeyStatus: string }) => {
      if (await detectBackend()) return api.journey.save(body);
      lsSet(K.progress, body);
      return { success: true, progress: body };
    },
  },

  // ---- Colleges ----
  colleges: {
    catalog: async (): Promise<{ success: boolean; colleges: College[] }> => {
      return { success: true, colleges: COLLEGES };
    },
    recommendations: async () => {
      if (await detectBackend()) {
        const res = await api.colleges.recommendations();
        return { ...res, saved: (): boolean => false };
      }
      const profile = (ls<StudentProfile | null>(K.profile, null) || emptyProfile());
      const prefs = ls<Record<string, unknown> | null>(K.prefs, {} as Record<string, unknown>) || {};
      const recProfile: StudentProfile = {
        ...emptyProfile(),
        ...profile,
        destination: ((profile.destination as string) || (prefs.destination as string) || 'India') as StudentProfile['destination'],
        level: ((profile.level as string) || (prefs.programmeLevel as string) || "Bachelor's") as StudentProfile['level'],
        course: ((profile.course as string) || (prefs.preferredCourse as string) || 'Engineering') as StudentProfile['course'],
        budget: Number(profile.budget || prefs.annualTuitionBudget || 200000) as number,
        accommodation: ((profile.accommodation as string) || (prefs.accommodationType as string) || 'College hostel') as StudentProfile['accommodation'],
      };
      const recs = recommend(COLLEGES, recProfile);
      const saved = ls<string[]>(K.saved, []);
      return { success: true, recommendations: recs.map((r: Recommendation) => ({ ...r, saved: saved.includes(r.college.id) })), count: recs.length };
    },
    saved: async () => {
      if (await detectBackend()) return api.colleges.saved();
      const ids = ls<string[]>(K.saved, []);
      const saved = ids
        .map((id) => COLLEGES.find((c) => c.id === id))
        .filter(Boolean)
        .map((c) => ({ id: uid('sc'), user_id: 'local', collegeId: c!.id, collegeName: c!.name, location: `${c!.city}, ${c!.country}`, savedAt: new Date().toISOString() }));
      return { success: true, saved: saved.map((s) => ({ ...s, college: COLLEGES.find((c) => c.id === s.collegeId)! })) };
    },
    save: async (collegeId: string) => {
      if (await detectBackend()) return api.colleges.save(collegeId);
      const saved = ls<string[]>(K.saved, []);
      if (!saved.includes(collegeId)) saved.push(collegeId);
      lsSet(K.saved, saved);
      recordActivity(`Saved ${COLLEGES.find((c) => c.id === collegeId)?.name || 'a college'}`);
      return { success: true, saved: { id: collegeId, collegeId } as never };
    },
    remove: async (id: string) => {
      if (await detectBackend()) return api.colleges.remove(id);
      lsSet(K.saved, ls<string[]>(K.saved, []).filter((x) => x !== id));
      return { success: true };
    },
    compare: async (ids: string[]) => {
      if (await detectBackend()) return api.colleges.compare(ids);
      return { success: true, colleges: ids.map((id) => COLLEGES.find((c) => c.id === id)).filter(Boolean) as College[] };
    },
  },

  // ---- Scholarships ----
  scholarships: {
    list: async (params?: { destination?: string; q?: string }) => {
      if (await detectBackend()) return api.scholarships.list(params);
      let list = SCHOLARSHIPS.map((s) => ({ ...s, applicationUrl: s.link, source: 'sample' }));
      if (params?.destination === 'Abroad') list = list.filter((s) => s.forAbroad);
      if (params?.destination === 'India') list = list.filter((s) => !s.forAbroad);
      if (params?.q) {
        const q = params.q.toLowerCase();
        list = list.filter((s) => s.name.toLowerCase().includes(q) || s.eligibility.toLowerCase().includes(q));
      }
      return { success: true, scholarships: list };
    },
    tracked: async () => {
      if (await detectBackend()) return api.scholarships.tracked();
      const tracked = ls<{ id?: string; scholarship_id: string; applicationStatus: string; updatedAt: string }[]>(K.tracked, []);
      return {
        success: true,
        tracked: tracked.map((t) => {
          const s = SCHOLARSHIPS.find((x) => x.id === t.scholarship_id)!;
          return {
            id: uid('st'),
            user_id: 'local',
            scholarship_id: t.scholarship_id,
            applicationStatus: t.applicationStatus,
            createdAt: t.updatedAt,
            updatedAt: t.updatedAt,
            scholarship: { ...s, applicationUrl: s.link, source: 'sample' as string | null },
          };
        }),
      };
    },
    track: async (scholarshipId: string) => {
      if (await detectBackend()) return api.scholarships.track(scholarshipId);
      const tracked = ls<{ scholarship_id: string; applicationStatus: string; updatedAt: string }[]>(K.tracked, []);
      if (!tracked.some((t) => t.scholarship_id === scholarshipId)) {
        tracked.push({ scholarship_id: scholarshipId, applicationStatus: 'Interested', updatedAt: new Date().toISOString() });
        lsSet(K.tracked, tracked);
      }
      return { success: true, tracked: { id: scholarshipId, scholarship_id: scholarshipId } as never };
    },
    updateStatus: async (id: string, applicationStatus: string) => {
      if (await detectBackend()) return api.scholarships.updateStatus(id, applicationStatus);
      const tracked = ls<{ id?: string; scholarship_id: string; applicationStatus: string; updatedAt: string }[]>(K.tracked, []);
      const t = tracked.find((x) => x.scholarship_id === id || x.id === id);
      if (t) { t.applicationStatus = applicationStatus; t.updatedAt = new Date().toISOString(); }
      lsSet(K.tracked, tracked);
      return { success: true };
    },
  },

  // ---- Loans ----
  loans: (): Loan[] => LOANS,

  // ---- Applications ----
  applications: {
    list: async () => {
      if (await detectBackend()) return api.applications.list();
      return { success: true, applications: ls<{ id: string; collegeId: string; collegeName: string; location: string; status: string; notes?: string; createdAt: string; updatedAt: string }[]>(K.applications, []) };
    },
    create: async (body: { collegeId: string; status: string; notes?: string }) => {
      if (await detectBackend()) return api.applications.create(body);
      const college = COLLEGES.find((c) => c.id === body.collegeId);
      const app = { ...body, id: uid('app'), collegeName: college?.name || '', location: college ? `${college.city}, ${college.country}` : '', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
      const apps = ls<never[]>(K.applications, []);
      apps.push(app as never);
      lsSet(K.applications, apps);
      recordActivity(`Started application to ${app.collegeName}`);
      return { success: true, application: app };
    },
    update: async (id: string, body: { status?: string; notes?: string }) => {
      if (await detectBackend()) return api.applications.update(id, body);
      const apps = ls<{ id: string; status: string; notes?: string; updatedAt: string }[]>(K.applications, []);
      const a = apps.find((x) => x.id === id);
      if (a) { Object.assign(a, body, { updatedAt: new Date().toISOString() }); }
      lsSet(K.applications, apps);
      return { success: true };
    },
    remove: async (id: string) => {
      if (await detectBackend()) return api.applications.remove(id);
      lsSet(K.applications, ls<{ id: string }[]>(K.applications, []).filter((x) => x.id !== id));
      return { success: true };
    },
  },

  // ---- Documents ----
  documents: {
    list: async () => {
      if (await detectBackend()) return api.documents.list();
      return { success: true, documents: ls<{ id: string; documentName: string; documentType: string; storagePath: string; createdAt: string }[]>(K.documents, []) };
    },
    upload: async (file: File) => {
      if (await detectBackend()) return api.documents.upload(file);
      const doc = {
        id: uid('doc'),
        documentName: file.name,
        documentType: file.type || 'application/pdf',
        storagePath: file.name,
        createdAt: new Date().toISOString(),
      };
      const docs = ls<never[]>(K.documents, []);
      docs.push(doc as never);
      lsSet(K.documents, docs);
      recordActivity(`Uploaded ${file.name}`);
      return { success: true, document: doc };
    },
    remove: async (id: string) => {
      if (await detectBackend()) return api.documents.remove(id);
      lsSet(K.documents, ls<{ id: string }[]>(K.documents, []).filter((x) => x.id !== id));
      return { success: true };
    },
  },

  // ---- Guest sessions ----
  guest: {
    createSession: async () => {
      if (await detectBackend()) return api.guest.createSession();
      const id = uid('gs');
      lsSet(K.session, { id, profile: {}, saved: [], compared: [], scholarships: [], recs: [], progress: { currentStep: 'destination', completedSteps: '' }, expiresAt: new Date(Date.now() + 7 * 864e5).toISOString() });
      return { success: true, sessionId: id, expiresAt: new Date(Date.now() + 7 * 864e5).toISOString() };
    },
    getSession: async (id: string) => {
      if (await detectBackend()) return api.guest.getSession(id);
      const session = ls<Record<string, unknown> | null>(K.session, null);
      if (!session || session.id !== id) return { success: false, session: null as never, error: 'Session not found or expired.' };
      return { success: true, session: session as never };
    },
    updateSession: async (body: { sessionId: string; profile: Record<string, unknown>; savedCollegeIds?: string; comparedCollegeIds?: string; scholarshipIds?: string; recommendationIds?: string; progress?: { currentStep: string; completedSteps: string } }) => {
      if (await detectBackend()) return api.guest.updateSession(body);
      const session = { ...ls<Record<string, unknown> | null>(K.session, {}), ...body };
      lsSet(K.session, session);
      return { success: true, session: session as never };
    },
    signup: async (body: { sessionId: string; fullName: string; email: string; password: string }) => {
      // Guest migration: persist guest session, then create the account.
      if (await detectBackend()) return api.guest.signup(body);
      const guest = ls<Record<string, unknown> | null>(K.session, null);
      if (guest) {
        lsSet(K.profile, guest.profile || null);
        lsSet(K.prefs, {
          destination: guest.destination,
          programmeLevel: guest.programmeLevel,
          preferredCourse: guest.preferredCourse,
          accommodationType: guest.accommodationType,
        });
        lsSet(K.saved, String(guest.savedCollegeIds || '').split(',').filter(Boolean));
        lsSet(K.compare, String(guest.comparedCollegeIds || '').split(',').filter(Boolean));
      }
      return data.auth.register(body);
    },
    merge: async (sessionId: string) => {
      if (await detectBackend()) return api.guest.merge(sessionId);
      const guest = ls<Record<string, unknown> | null>(K.session, null);
      if (guest) {
        if (!ls(K.profile, null)) lsSet(K.profile, guest.profile || null);
        if (!ls(K.saved, []).length && guest.savedCollegeIds) lsSet(K.saved, String(guest.savedCollegeIds).split(',').filter(Boolean));
      }
      return { success: true, message: 'Guest journey merged into your account.' };
    },
    deleteSession: (id: string) => {
      if (isBackendAvailable()) return api.guest.deleteSession(id).catch(() => ({ success: true }));
      if (ls<Record<string, unknown> | null>(K.session, null)?.id === id) lsSet(K.session, null);
      return Promise.resolve({ success: true });
    },
  },

  // ---- Reports (hybrid: backend send when available, client-side + deep-link otherwise) ----
  reports: {
    generate: async (email?: string) => {
      if (await detectBackend()) return api.reports.generate(email);
      const profile = (ls<StudentProfile | null>(K.profile, null) || emptyProfile());
      const recs = ls<Recommendation[]>(K.recs, []);
      const csv = buildReportCSV(profile, recs, SCHOLARSHIPS);
      return { success: true, csv, filename: reportFilename(email || profile.studentEmail || 'student'), provider: 'local' };
    },
    email: async (email: string, consent: boolean) => {
      if (await detectBackend()) return api.reports.email(email, consent);
      const profile = (ls<StudentProfile | null>(K.profile, null) || emptyProfile());
      const recs = ls<Recommendation[]>(K.recs, []);
      const csv = buildReportCSV(profile, recs, SCHOLARSHIPS);
      const filename = reportFilename(email);
      const subject = 'Your Personalised ASK JUNO College Admission Report';
      const body = `Hi ${profile.studentName || 'Student'},\n\nPlease find your personalised ASK JUNO College Admission Report attached as a CSV file (${filename}).\n\nThis file contains your profile, preferences, college recommendations, comparison, scholarships and loan options.\n\n— Ask Juno`;
      const mailto = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      window.location.href = mailto;
      const record = { id: uid('r'), channel: 'email', format: 'csv', recipient: email, subject, status: 'pending', note: 'Open your email app to attach and send the CSV manually.', createdAt: new Date().toISOString() };
      const reports = ls<never[]>(K.reports, []);
      reports.push(record as never);
      lsSet(K.reports, reports);
      return { success: true, note: 'Opening your email app — attach the downloaded CSV manually.', csv, filename, provider: 'local-mailto' };
    },
    whatsapp: async (phone: string, consent: boolean) => {
      if (await detectBackend()) return api.reports.whatsapp(phone, consent);
      const profile = (ls<StudentProfile | null>(K.profile, null) || emptyProfile());
      const message = `Hi ${profile.studentName || 'Student'}, here's your personalised ASK JUNO College Admission Report (PDF). Please download the PDF and attach it to this message. — Ask Juno`;
      const clean = phone.replace(/[^0-9]/g, '');
      const url = `https://wa.me/${clean}?text=${encodeURIComponent(message)}`;
      window.location.href = url;
      const record = { id: uid('r'), channel: 'whatsapp', format: 'pdf', recipient: phone, subject: null, status: 'pending', note: 'Opening WhatsApp — attach the downloaded PDF manually.', createdAt: new Date().toISOString() };
      const reports = ls<never[]>(K.reports, []);
      reports.push(record as never);
      lsSet(K.reports, reports);
      return { success: true, note: 'Opening WhatsApp — attach the downloaded PDF manually.', available: false, provider: 'local-whatsapp' };
    },
    pdf: async () => {
      if (await detectBackend()) return api.reports.pdf();
      const profile = (ls<StudentProfile | null>(K.profile, null) || emptyProfile());
      const recs = ls<Recommendation[]>(K.recs, []);
      const { buildClientPDF } = await import('./report');
      const pdfB64 = await buildClientPDF(profile, recs, SCHOLARSHIPS, LOANS);
      return { success: true, pdf: pdfB64, filename: reportFilename(profile.studentEmail || 'student').replace('.csv', '.pdf'), provider: 'local' };
    },
    list: async () => {
      if (await detectBackend()) return api.reports.list();
      return { success: true, reports: ls<never[]>(K.reports, []) };
    },
  },

  whatsapp: {
    status: async () => {
      if (await detectBackend()) {
        try { return await api.whatsapp.status(); } catch { return { success: true, available: false }; }
      }
      return { success: true, available: false };
    },
  },

  // ---- Activity ----
  activity: (): { text: string; at: string }[] => ls(K.activity, []),
};

// Re-export so components can type against the same shapes.
export type { AuthResult, AuthUser, College, Recommendation, Scholarship, Loan, StudentProfile };
