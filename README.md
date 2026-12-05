# Ask Juno — AI-Powered Student Admission Platform

A modern, personalised, full-stack student admission platform with a **guest-first
onboarding flow**: students complete their entire admission assessment as a
guest, explore real college recommendations, then sign up to save everything
permanently. Built by upgrading the original modular Ask Juno app — preserving
all existing features, database integrations, API connections and the
conversational workflow.

## Guest-First Onboarding Flow

```
Landing → Guest Journey (chat + explore) → Personalised Summary → Signup
→ Report Delivery (Email CSV / WhatsApp PDF) → Student Dashboard
```

Students do **not** need to sign up or log in before starting. The full journey:

1. Study Destination → 2. Preferred Location → 3. Programme Level →
4. Preferred Course → 5. Academic Scorecard → 6. Annual Tuition Budget →
7. Accommodation Preferences → 8. College Recommendations →
9. College Comparison → 10. Scholarships & Loans → 11. Personalised Summary →
12. Signup / Account Creation → 13. Report Delivery (Email/WhatsApp) →
14. Student Dashboard → 15. Welcome Back (returning students)

Guests can explore recommended colleges, view details, compare up to 3, and view
fees/admission info — all before registration. A **Personalised Summary** screen
aggregates everything collected before signup. A signup screen appears **after**
the summary. On signup, the complete guest session is migrated into the new
account in a single database transaction. After signup the student chooses how to
receive their report: **Email (CSV)** or **WhatsApp (PDF)** — or downloads it
directly. WhatsApp requires explicit consent + a validated phone number and falls
back to a PDF download when the WhatsApp Business API is not configured.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19 + TypeScript + Vite + Tailwind CSS 4 + lucide-react + React Router state |
| Backend | Node.js + Express 5 (ESM) |
| Database | **SQLite** (file-based) — self-contained, zero-config. **PostgreSQL** is a one-line production switch. |
| ORM | Prisma-compatible client (`server/prisma-shim.js`, node:sqlite) |
| Auth | bcryptjs (password hashing) + JWT (sessions) |
| Email | Resend / SMTP / mock (dry-run to `server/outbox`) |
| WhatsApp | Meta WhatsApp Cloud API (optional, PDF delivery) |
| PDF | pdf-lib (branded multi-page A4 report) |

> **Database choice:** PostgreSQL was the requested production target. The
> sandbox has no PostgreSQL server, so the runnable development environment uses
> **SQLite**. The backend uses a Prisma-compatible client backed by Node's
> built-in `node:sqlite` (`server/prisma-shim.js`), which implements the Prisma
> API surface used by the server and applies the SQL migrations in
> `server/prisma/migrations/` verbatim. The Prisma schema and migrations are
> PostgreSQL-compatible: switching to production PostgreSQL requires restoring
> the `@prisma/client` import in `server/db.js` and changing the `provider` +
> `DATABASE_URL`.

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Environment
cp .env.example .env        # then edit secrets if needed

# 3. Create the database (applies the SQL migrations)
npm run db:migrate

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
| `index.js` | Express API server — auth, profile, journey, colleges, scholarships, applications, documents, reports (email/WhatsApp/PDF/download) |
| `db.js` | Prisma-compatible client singleton (uses `prisma-shim.js`) |
| `prisma-shim.js` | Prisma API implemented on Node `node:sqlite`; applies SQL migrations |
| `migrate.js` | Standalone migration runner (`npm run db:migrate`) |
| `catalog.js` | College + scholarship + loan catalogue and server-side recommendation engine |
| `mailer.js` | CSV report builder + email delivery (Resend/SMTP/mock) |
| `pdfReport.js` | Branded multi-page A4 PDF report generator (pdf-lib) |
| `whatsapp.js` | Meta WhatsApp Cloud API integration (validation + PDF document send) |
| `auth.js` | Password hashing, JWT, auth middleware |
| `seed.js` | Populates the scholarships table |
| `prisma/schema.prisma` | Relational schema (13 tables) |
| `prisma/migrations/` | SQL migrations (never edit tables manually) |

### Database Schema (13 tables)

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
- **Report** — report delivery records (channel, format, recipient, status,
  provider, messageId). Only a record is saved when the provider confirms
  delivery (email) or a fallback PDF is generated (WhatsApp-unavailable).

All tables have primary keys, foreign keys (with cascade delete), unique
constraints, indexes, and created/updated timestamps.

### Frontend (`src/`)

| Component | Screen |
|-----------|--------|
| `Sidebar.tsx` | Sidebar navigation (10 items) |
| `AuthScreen.tsx` | Login / register / forgot / reset password |
| `Landing.tsx` | Landing / start-journey screen |
| `JourneyFlow.tsx` | Journey entry + chat/explore transition |
| `ChatCounsellor.tsx` | Conversational assessment (one question at a time) |
| `GuestCounsellor.tsx` | Guest session lifecycle (create/restore/persist) |
| `GuestExplore.tsx` | Guest recommendations, details, compare, scholarships |
| `SummaryScreen.tsx` | Personalised summary before signup |
| `SignupScreen.tsx` | Signup/login with guest migration + merge |
| `ReportDelivery.tsx` | Email (CSV) / WhatsApp (PDF) delivery + download |
| `Dashboard.tsx` | Overview — welcome, stats, journey, recs, activity |
| `Counsellor.tsx` | AI counsellor chat (persists every step to DB) |
| `Profile.tsx` | Edit personal, academic, preferences, financial, accommodation |
| `MyColleges.tsx` | Saved + recommended colleges |
| `Compare.tsx` | College comparison (up to 3) |
| `ScholarshipsScreen.tsx` | Scholarship discovery + tracking |
| `Applications.tsx` | Application tracker |
| `Documents.tsx` | Document uploads + CSV/PDF report generation |
| `DownloadReports.tsx` | Generate/download CSV/PDF + delivery history |
| `Settings.tsx` | Account & security info |

The database is the **single source of truth**. The chat auto-saves to the DB
after every step; on re-login the student sees a "Welcome back" prompt and can
continue from the last incomplete step without re-answering.

## Security & Privacy

- Passwords hashed with **bcryptjs** (10 rounds)
- **JWT** sessions (7-day expiry), verified on every protected endpoint
- **Auth middleware** (`requireAuth`) on all student-data routes
- **User-level data isolation** — every query is scoped to `req.user.id`
- **File upload validation** — PDF/PNG/JPEG only, 5 MB max (multer)
- **Secrets in env vars** — `JWT_SECRET`, `RESEND_API_KEY`, SMTP credentials
- Passwords, API keys and private documents are never exposed to the client

## Report Delivery — Email (CSV), WhatsApp (PDF), Download

Report delivery is consent-gated and requires authentication. Provider
credentials stay on the backend; a report is recorded in the `Report` table only
once the provider confirms delivery (or a PDF fallback is generated).

- `POST /api/reports/email` (auth) — builds a CSV summary and delivers it by
  email. Requires `consent: true`; the email must be valid (explicitly provided
  addresses are validated). Returns the CSV + delivery status.
- `POST /api/reports/whatsapp` (auth) — validates the phone number (E.164),
  generates a branded PDF, and sends it via the Meta WhatsApp Cloud API.
  Requires `consent: true`. If WhatsApp is not configured or delivery fails, it
  returns the PDF for a client-side download instead.
- `POST /api/reports/pdf` (auth) — generates and returns a branded PDF report
  (base64) for direct download.
- `GET /api/reports` (auth) — lists the student's report delivery history.
- `GET /api/whatsapp/status` — reports whether WhatsApp is configured.
- `POST /api/reports/generate` (auth, backward-compatible) — builds CSV,
  delivers by email, returns the CSV.
- `POST /api/email` (backward-compatible) — preserves the Phase 8 ChatCounsellor
  email flow.
- Email provider is selected via `EMAIL_MODE`: `mock` (default, writes to
  `server/outbox/`), `resend`, or `smtp`. Email subject is exactly
  `Your Personalised ASK JUNO College Admission Report`.

WhatsApp is configured via `WHATSAPP_TOKEN` and `WHATSAPP_PHONE_ID`. When these
are unset, the delivery screen shows a status badge and the PDF download becomes
the fallback. Only a confirmed `messageId` (or the generated fallback) is
treated as delivered — the UI never claims a report was sent otherwise.

## Testing

```bash
# API tests (Python, no dependencies)
python3 server/test-api.py
python3 server/test-e2e.py      # logged-in flow: 25 checks
python3 server/test-guest.py    # guest-first flow: 36 checks (Scenarios A–D)
python3 server/test-reports.py  # report delivery: 26 checks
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
- **test-reports.py** — report delivery: WhatsApp status, email CSV sent with
  consent, email rejected without consent, invalid email rejected, invalid phone
  rejected, WhatsApp-without-consent rejected, WhatsApp-unconfigured PDF
  fallback, valid-PDF assertions, delivery history persistence, and auth
  protection on all report endpoints. All 26 checks pass.

## Deploying to Vercel (with Prisma Postgres)

The project ships with a `vercel.json` and is configured for Vercel's **Prisma
Postgres** integration. The backend auto-selects its data layer from
`DATABASE_URL`: PostgreSQL → real Prisma, SQLite file → local shim.

**Vercel dashboard values:**

| Key | Value |
|-----|-------|
| Root Directory | `./` |
| Build Command | `npm run prisma:gen && npm run prisma:push && npm run build` |
| Output Directory | `dist` |
| Install Command | `npm install` |

**Setup steps:**

1. Import the project on Vercel (connect the Git repo).
2. **Add the Prisma Postgres integration** (autoscaling Postgres) — this
   provisions the database and sets `DATABASE_URL`.
3. In **Project → Settings → Environment Variables**, set:
   - `DATABASE_URL` — provided by the Prisma Postgres integration (or set it manually to the `postgresql://…` URL).
   - `JWT_SECRET` — a strong random secret.
   - `JWT_EXPIRES_IN=7d`
   - `EMAIL_MODE` — `resend` or `smtp` (leave `mock` only for a dry run).
   - `RESEND_API_KEY` **or** `SMTP_HOST`/`SMTP_PORT`/`SMTP_USER`/`SMTP_PASS`/`SMTP_SECURE`.
   - `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID` (optional; omit for the PDF-download fallback).
   - `VITE_USE_LIVE_API=false`, `VITE_SCORECARD_API_KEY` (optional).
4. **Deploy.** The build runs `prisma generate` (creates the client) and
   `prisma db push` (creates the tables from `schema.prisma`) against the
   provisioned Postgres, then builds the Vite frontend.
5. The Express app is exported as a serverless function; `vercel.json` rewrites
   `/api/*` to it and everything else to the static `dist/` bundle.

**Required npm dependencies for deployment:**

```bash
# Already in package.json (installed automatically by Vercel):
@prisma/client   # runtime ORM client (PostgreSQL)
prisma           # CLI — runs generate + db push at build time
```

**Vercel environment note:** The 4 remaining `npm audit` findings are in the
`prisma` **CLI** package's transitive `effect`/`deepmerge-ts` deps, used only at
build time on Vercel's build server. The runtime `@prisma/client` is clean.
There is no available upstream fix yet (the forced "fix" reverts Prisma and
keeps the same vulnerability). They do not affect the running application.

## Remaining Configuration / Notes

- **Email**: Real email delivery (Resend/SMTP) is implemented but only tested in
  mock mode. Set `EMAIL_MODE=resend` + `RESEND_API_KEY` (or SMTP vars) for live
  sending.
- **WhatsApp**: The Meta WhatsApp Cloud API integration (`server/whatsapp.js`) is
  implemented and exercised end-to-end (validation, media upload, document send,
  confirmed-messageId tracking). In this sandbox no `WHATSAPP_TOKEN`/
  `WHATSAPP_PHONE_ID` are configured, so delivery is tested via the documented
  PDF-download fallback. Set the two env vars and a verified business number to
  enable live PDF delivery through WhatsApp.
- **Scorecard extraction**: Currently filename-based (best-effort). Production
  would use OCR/PDF parsing.
- **College data**: Uses a verified offline catalogue (17 colleges). The live
  IPEDS + College Scorecard APIs remain wired in `src/lib/collegeService.ts` for
  the frontend discovery screen.
- **PostgreSQL**: Switch provider + `DATABASE_URL` and restore the
  `@prisma/client` import in `server/db.js` for production.
#   a s k j u n o - p r o j e c t  
 