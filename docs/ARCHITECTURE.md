# آزمون‌یار — Architecture & Analysis (Phase 1 deliverables)

> Source code, database and docs are in English. **Everything a user sees is Persian (RTL).**

## 0. Stack decisions (deviations from the brief)

| Brief | Used | Why |
|---|---|---|
| NestJS backend | Next.js 16 App Router: Server Actions + Route Handlers, organised as a **modular monolith** under `src/server` and `src/app/actions` | The runtime for this project is a single Next.js app. One deployable, no CORS/CSRF split, types shared end-to-end. Module boundaries are kept (see §3) so a NestJS extraction remains possible. |
| Prisma | **Drizzle ORM** (`drizzle-orm/pg-core`) + `drizzle-kit push` | Provided toolchain; equivalent typed schema/migrations. |
| Swagger/OpenAPI | This document (§6) lists every endpoint/action | Server Actions are not public REST; only `/api/health` and `/api/media/:id` are HTTP endpoints. |
| Jest/Supertest/Playwright | **Vitest** (unit + DB integration). Playwright E2E is the next step (§10) | Faster, TS-native, no extra config. |
| Redis / jobs | **Not introduced** | Attempt expiry is lazy + on-read (see §3.4); rate-limit is in-memory (swap for Redis when scaling to >1 instance). |

## 1. Software Requirements Specification (summary)

### Functional requirements
- **FR-AUTH** register / login / logout / password recovery / profile edit / change password; roles `candidate`, `admin`.
- **FR-STRUCT** admin CRUD for fields (رشته), exam groups, subjects, topics (soft delete, blocked while questions reference them).
- **FR-QB** question bank: text (+KaTeX, code), image, field/group/subject/topic, year, exam type, number, difficulty, N options, correct option, explanation, source, status (draft/published).
- **FR-SEARCH** server-side filters (field, group, subject, topic, year, type, difficulty, has-explanation), keyword, sort, pagination, clear filters.
- **FR-BUILDER** exam builder with live availability check, no duplicate questions, insufficient-questions error, negative marking & subject coefficients as per-exam settings, saved to account.
- **FR-EXAM** timed online exam: autosave, navigation, mark-for-review, restore after refresh/reconnect, server-authoritative deadline, auto-expiry, idempotent submit.
- **FR-RESULT** counts, percentage, duration, per-subject/topic stats, answer review with explanations.
- **FR-DASH** real aggregates from attempts: totals, average, correct/wrong, recent activity, per subject/topic, charts, empty states.
- **FR-FAV** per-user bookmarks (unique per user+question), list + filters.
- **FR-ADMIN** users (search, edit, role, activate/deactivate), questions (CRUD, image upload, publish), bulk JSON import (all-or-nothing with error report), statistics, audit log.

### Non-functional requirements
- **Localization**: `lang="fa" dir="rtl"`, Vazirmatn FD font (Persian digits), Solar Hijri dates via `Intl` (`fa-IR-u-ca-persian`, Asia/Tehran, 24h), `src/lib/fa.ts` is the single formatting module, money helper in تومان. Dates stored as UTC `timestamptz`.
- **Security**: see §9. **Performance**: all filtering/pagination in SQL with indexes; no full-bank load in the browser. **Integrity**: exam snapshots. **Maintainability**: small modules, strict TypeScript, tests for business rules.

## 2. Use cases

Actors: **Visitor**, **Candidate**, **Administrator** (inherits Candidate), **System** (timer/expiry).

```mermaid
flowchart LR
  V([Visitor]) --> UC1(Register) & UC2(Login) & UC3(Recover password)
  C([Candidate]) --> UC4(Browse & filter questions) & UC5(Practice a question) & UC6(Favorite a question)
  C --> UC7(Build custom exam) --> UC8(Take exam) --> UC9(View result & review)
  C --> UC10(View dashboard) & UC11(Edit profile)
  A([Administrator]) -->|inherits| C
  A --> UC12(Manage users) & UC13(Manage field/group/subject/topic) & UC14(Manage questions) & UC15(Bulk import) & UC16(View statistics)
  S([System]) --> UC17(Auto-expire overdue attempt) -.includes.-> UC18(Grade attempt)
  UC8 -.includes.-> UC18
```

## 3. System architecture

```mermaid
flowchart TB
  subgraph Browser
    RSC[Server-rendered pages RTL] --- CC[Client islands: ExamRunner, ExamBuilder, Filters, ActionForm]
  end
  subgraph Next["Next.js app (modular monolith)"]
    PX[proxy.ts optimistic gate] --> PAGES[app/* pages & layouts]
    PAGES --> ACT[app/actions/* Server Actions: validate + authorize + rate-limit]
    ACT --> SVC[server/* services: questions, exams, dashboard, admin, media]
    SVC --> LIB[lib/*: grading, fa, rich-text, auth, validation, audit]
    API[/api/health, /api/media/:id/]
  end
  SVC --> DB[(PostgreSQL via Drizzle)]
  API --> DB
  SVC --> FS[(uploads/ volume)]
```

### 3.1 Module responsibilities
| Module | Location | Responsibility |
|---|---|---|
| auth / users / roles | `lib/auth/*`, `actions/auth.ts`, `actions/admin.ts` | scrypt hashing, DB-backed sessions (SHA-256 hashed token, httpOnly cookie), RBAC (`requireUser`/`requireAdmin`), reset tokens |
| fields, exam-groups, subjects, topics | `db/schema.ts`, `server/structure.ts`, `actions/admin.ts` | hierarchy + soft delete + integrity checks |
| questions | `server/questions.ts`, `actions/admin.ts` | search/filter/pagination SQL, CRUD, import |
| exams / exam-attempts | `server/exams.ts`, `actions/exams.ts` | generation, snapshots, attempt lifecycle, grading |
| bookmarks | `actions/bookmarks.ts` | idempotent toggle |
| dashboard | `server/dashboard.ts` | SQL aggregates |
| admin | `server/admin.ts`, `app/(admin)` | stats, user list, audit |
| media | `server/media.ts`, `api/media/[id]` | magic-byte validated uploads, authenticated serving |
| common | `lib/*`, `components/*` | formatting, validation, design system |

### 3.2 Folder structure
`src/app/(auth|app|exam|admin)` route groups · `src/app/actions` · `src/server` · `src/lib` · `src/components` · `src/db` · `tests/` · `docs/` · `scripts/`.

### 3.3 Exam integrity
At generation, each question is copied into `exam_questions.snapshot` (text, options, correct position, explanation). Grading reads **only the snapshot**; later edits/deletes in the bank never alter an exam (tested).

### 3.4 Timing
`exam_attempts.ends_at` is computed on the server. The client gets `serverNow` and corrects for clock skew, but the **server** rejects writes after `ends_at + 3s`, and finalises overdue attempts lazily (on load, on write, and on list pages). Finalisation is an atomic `UPDATE … WHERE status='in_progress'`, so duplicate submissions are no-ops; a partial unique index allows one active attempt per exam.

## 4. Database ERD

```mermaid
erDiagram
  users ||--o{ sessions : has
  users ||--o{ password_resets : has
  users ||--o{ exams : creates
  users ||--o{ exam_attempts : takes
  users ||--o{ bookmarks : saves
  users ||--o{ audit_logs : performs
  fields ||--o{ exam_groups : contains
  fields ||--o{ subjects : contains
  subjects ||--o{ topics : contains
  fields ||--o{ questions : classifies
  exam_groups ||--o{ questions : classifies
  subjects ||--o{ questions : classifies
  topics ||--o{ questions : classifies
  media_files ||--o{ questions : illustrates
  questions ||--|{ question_options : has
  questions ||--o| question_explanations : has
  questions ||--o{ bookmarks : bookmarked
  exams ||--|{ exam_questions : snapshots
  exams ||--o{ exam_attempts : attempted
  exam_attempts ||--o{ user_answers : records
  exam_questions ||--o{ user_answers : answered
```
Notes: `UserStatistics` from the brief is **computed live** from `exam_attempts/exam_questions/user_answers` (always exact, no cache invalidation); a materialised table can be added if volume requires. Indexes exist on all foreign keys, year, status, and `(user_id, started_at)`.

## 5. Frontend routes
Public: `/`, `/login`, `/register`, `/forgot-password`, `/reset-password/[token]`.
Candidate: `/dashboard`, `/questions`, `/questions/[id]`, `/exams`, `/exams/new`, `/exams/[id]`, `/attempts/[id]` (focus mode), `/attempts/[id]/result`, `/favorites`, `/profile`.
Admin: `/admin`, `/admin/users`, `/admin/fields`, `/admin/subjects`, `/admin/topics`, `/admin/questions`, `/admin/questions/new`, `/admin/questions/[id]/edit`, `/admin/import`.

## 6. API design (mutations are Server Actions — POST with built-in Origin/CSRF check)

| Area | Operation | Source |
|---|---|---|
| Auth | register, login, logout, forgotPassword, resetPassword, updateProfile, changePassword | `actions/auth.ts` |
| Questions (read) | `GET /questions?q&field&group&subject&topic&year&examType&difficulty&explained&sort&page` | `server/questions.ts` |
| Bookmarks | setBookmark(questionId, bool) | `actions/bookmarks.ts` |
| Exams | checkAvailability(filters), createExam, startExam | `actions/exams.ts` |
| Attempts | saveAnswer, markQuestion, submitExam | `actions/exams.ts` |
| Admin | saveStructure, deleteStructure, updateUser, saveQuestion, deleteQuestion, setQuestionStatus, importQuestions | `actions/admin.ts` (all call `requireAdmin()`) |
| HTTP | `GET /api/health`, `GET /api/media/:id` (auth required) | `app/api` |

## 7. Task breakdown (implemented in this order)
1 schema → 2 lib (fa, validation, auth) → 3 auth pages → 4 structure + question services → 5 bank + filters + favorites → 6 exam builder/generation → 7 exam runner + grading → 8 result/dashboard → 9 admin (structure, users, questions, import, stats) → 10 tests, security headers, docs, Docker.

## 8. Technical risks
- **Single-instance rate limiting** (in-memory) → move to Redis behind a multi-instance deployment.
- **Password-reset e-mail**: no SMTP provider configured; link is logged server-side (and optionally shown when `RESET_LINK_IN_RESPONSE=true`, dev only). Plug a mailer into `forgotPasswordAction`.
- **Uploads on local disk**: mount a persistent volume (see `docker-compose.yml`) or move to object storage.
- **Lazy expiry**: abandoned attempts are finalised on next access; add a cron/job if reports must be real-time.
- **Content authoring**: KaTeX syntax errors render inline in red instead of breaking the page.

## 9. Security analysis
| Risk | Protection |
|---|---|
| SQLi | Drizzle parameterised queries; `ILIKE` terms escaped; no string-built SQL with user data |
| XSS | React escaping; KaTeX with `trust:false`; CSP + `nosniff`; uploads served with sandbox CSP |
| CSRF | Server Actions enforce Origin; `SameSite=Lax` httpOnly session cookie |
| Broken access control | `requireUser`/`requireAdmin` in every layout, page and action; ownership filters (`user_id`) on attempts/exams; correct answers never sent to the client during an exam |
| Brute force | per-IP and per-account login limits, register/forgot/reset limits |
| Auth | scrypt (N=16384) + salt, constant-time compare, dummy-hash on unknown e-mail, hashed session & reset tokens, sessions revoked on reset/deactivation |
| Uploads | 2 MB cap, magic-byte sniffing (PNG/JPEG/WebP/GIF), random filenames, outside web root |
| Data exposure | generic login errors, no stack traces to users, secrets only from env |
| Audit | admin mutations recorded in `audit_logs` |
| Backups | `scripts/backup.sh` (pg_dump, 14-day retention) — schedule via cron |

## 10. Roadmap / next steps
Phase 6 remaining: Playwright E2E (auth → build exam → take → result, RTL/responsive snapshots), SMTP mailer, Redis rate-limit, background expiry job, admin audit-log page, CSV import, question versioning UI.
