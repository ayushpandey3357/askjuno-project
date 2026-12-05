# Ask Juno — AI-Powered Student Admission Platform

A modern, personalised, full-stack student admission platform with a **guest-first
onboarding flow**: students complete their entire admission assessment as a
guest, explore real college recommendations, then sign up to save everything
permanently. Built by upgrading the original modular Ask Juno app — preserving
all existing features, database integrations, API connections and the
conversational workflow.

## Guest-First Onboarding Flow

```
Landing → Guest Journey (chat + explore) → Recommendations → Signup → Dashboard
```

Students do **not** need to sign up or log in before starting. The full journey:

1. Study Destination → 2. Preferred Location → 3. Programme Level →
4. Preferred Course → 5. Academic Scorecard → 6. Annual Tuition Budget →
7. Accommodation Preferences → 8. College Recommendations →
9. College Comparison → 10. Scholarships & Loans → 11. Student Details →
12. Signup / Account Creation → 13. Student Dashboard

Guests can explore recommended colleges, view details, compare up to 3, and view
fees/admission info — all before registration. A signup screen appears **after**
recommendations. On signup, the complete guest session is migrated into the new
account in a single database transaction.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19 + TypeScript + Vite + Tailwind CSS 4 + lucide-react + React Router state |
| Backend | Node.js + Express 5 (ESM) |
| Database | **SQLite** (via Prisma ORM) — self-contained, file-based. **PostgreSQL** is a one-line production switch. |
| ORM | Prisma 6 |
| Auth | bcryptjs (password hashing) + JWT (sessions) |
| Email | Resend / SMTP / mock (dry-run to `server/outbox`) |

> **Database choice:** PostgreSQL was the requested production target. The
> sandbox has no PostgreSQL server, so the runnable development environment uses
> **SQLite** via Prisma — a proper relational database with full ORM, migrations,
> foreign keys, unique constraints and indexes. The Prisma schema is
> PostgreSQL-compatible: switching to production PostgreSQL requires only
> changing the `provider` in `server/prisma/schema.prisma` and the `DATABASE_URL`.

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Environment
cp .env.example .env        # then edit secrets if needed

# 3. Create the database (runs the migration)
npx prisma migrate dev --name init --schema server/prisma/schema.prisma

# 4. Seed scholarships
npm run db:seed

# 5. Start the backend API (port 3001)
npm run server

# 6. Start the frontend (port 5173) — in another terminal
npm run dev
```

The Vite dev server proxies `/api` → `localhost:3001` (configured in
`vite.config.ts`).

## Architecture

### Backend (`server/`)

| File | Purpose |
|------|---------|
| `index.js` | Express API server — auth, profile, journey, colleges, scholarships, applications, documents, reports |
| `db.js` | Prisma client singleton |
| `catalog.js` | College + scholarship catalogue and server-side recommendation engine |
| `mailer.js` | CSV report builder + email delivery (Resend/SMTP/mock) |
| `auth.js` | Password hashing, JWT, auth middleware |
| `seed.js` | Populates the scholarships table |
| `prisma/schema.prisma` | Relational schema (11 tables) |
| `prisma/migrations/` | SQL migrations (never edit tables manually) |

### Database Schema (12 tables)

- **User** — student accounts (unique email, bcrypt-hashed password)
- **StudentProfile** — personal + academic (1:1 with User)
- **AdmissionPreferences** — destination, budget, accommodation (1:1)
- **AcademicDocument** — uploaded scorecards/documents
- **SavedCollege** — saved colleges (unique per user+college)
- **CollegeRecommendation** — persisted recommendations
- **Scholarship** — scholarship catalogue
- **StudentScholarship** — tracked scholarships (unique per user+scholarship)
- **AdmissionProgress** — journey progress (current step, completed steps)
- **Application** — application tracker (unique per user+college)
- **AuthToken** — email verification + password reset tokens
- **GuestSession** — guest assessment data (expires after 7 days). On signup,
  the entire session is migrated into the user's account in one transaction; on
  login-instead-of-signup, guest data is merged without overwriting existing
  values. Only the session ID is stored client-side — the database is the source
  of truth.

All tables have primary keys, foreign keys (with cascade delete), unique
constraints, indexes, and created/updated timestamps.

### Frontend (`src/`)

| Component | Screen |
|-----------|--------|
| `Sidebar.tsx` | Sidebar navigation (9 items) |
| `AuthScreen.tsx` | Login / register / forgot / reset password |
| `Dashboard.tsx` | Overview — welcome, stats, journey, recs, activity |
| `Counsellor.tsx` | AI counsellor chat (persists every step to DB) |
| `Profile.tsx` | Edit personal, academic, preferences, financial, accommodation |
| `MyColleges.tsx` | Saved + recommended colleges |
| `Compare.tsx` | College comparison (up to 3) |
| `ScholarshipsScreen.tsx` | Scholarship discovery + tracking |
| `Applications.tsx` | Application tracker |
| `Documents.tsx` | Document uploads + CSV report generation |
| `Settings.tsx` | Account & security info |

The database is the **single source of truth**. The chat auto-saves to the DB
after every step; on re-login the student sees a "Welcome back" prompt and can
continue from the last incomplete step without re-answering.

### Voice Conversations

The shared counsellor chat supports browser speech recognition and speech
synthesis when available. Voice answers and typed answers use the same chat
handlers and admission journey state; no voice backend, external voice SDK, or
additional browser storage is introduced. Students can continue by text when
their browser or microphone does not support voice input.

## Security & Privacy

- Passwords hashed with **bcryptjs** (10 rounds)
- **JWT** sessions (7-day expiry), verified on every protected endpoint
- **Auth middleware** (`requireAuth`) on all student-data routes
- **User-level data isolation** — every query is scoped to `req.user.id`
- **File upload validation** — PDF/PNG/JPEG only, 5 MB max (multer)
- **Secrets in env vars** — `JWT_SECRET`, `RESEND_API_KEY`, SMTP credentials
- Passwords, API keys and private documents are never exposed to the client

## Email & CSV Reports

- `POST /api/reports/generate` (auth-protected) — builds a CSV summary of the
  student's profile, recommendations and scholarships, delivers it by email, and
  returns the CSV for download.
- `POST /api/email` (backward-compatible) — preserves the Phase 8 ChatCounsellor
  email flow.
- Email provider is selected via `EMAIL_MODE`: `mock` (default, writes to
  `server/outbox/`), `resend`, or `smtp`.

## Testing

```bash
# API tests (Python, no dependencies)
python3 server/test-api.py
python3 server/test-e2e.py      # logged-in flow: 25 checks
python3 server/test-guest.py    # guest-first flow: 36 checks (Scenarios A–D)
node --experimental-strip-types --test tests/voice.test.ts
```

- **test-e2e.py** — logged-in flow: register → login → complete journey →
  academic details → ₹2,00,000 budget → accommodation → recommendations → save 3
  colleges → logout → login → verify persistence → update budget → recs refresh →
  **two-account isolation** → security checks. All 25 checks pass.
- **test-guest.py** — guest-first flow covering all required scenarios:
  - **A. New Student** — guest completes journey without signup → receives
    recommendations → signs up → verifies all guest data migrated → dashboard
  - **B. Existing Student** — guest completes assessment → logs in instead →
    merge offered → existing data NOT overwritten → guest colleges merged
  - **C. Registration Failure** — invalid signups rejected → guest data
    preserved → successful retry
  - **D. Returning Student** — logout → login → dashboard retrieves all saved
    data → no duplicate account
  All 36 checks pass.

## Remaining Configuration / Notes

- **Email**: Real email delivery (Resend/SMTP) is implemented but only tested in
  mock mode. Set `EMAIL_MODE=resend` + `RESEND_API_KEY` (or SMTP vars) for live
  sending.
- **Scorecard extraction**: Currently filename-based (best-effort). Production
  would use OCR/PDF parsing.
- **College data**: Uses a verified offline catalogue (17 colleges). The live
  IPEDS + College Scorecard APIs remain wired in `src/lib/collegeService.ts` for
  the frontend discovery screen.
- **PostgreSQL**: Switch provider + `DATABASE_URL` for production; run
  `npx prisma migrate deploy`.
#   a s k j u n o - p r o j e c t  
 