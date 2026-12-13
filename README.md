# ExamSlot

Self-service exam date sheet system for a multi-branch virtual university.
Admins manage branches, courses, students, course assignments and exam slots; students pick their exam
branch once, choose a slot per course, save and print their date sheet, and raise change requests.

> \*\*Live demo:\*\* https://examslot.vercel.app · \*\*Repository:\*\* https://github.com/ahmed-baber/exam-slot
>

## Status

|Phase|Scope|State|
|-|-|-|
|1|Foundation: auth (login / setup / forgot / reset), roles, schema, seed|Automated + manual tests passed|
|2|Admin CRUD: branches, courses, students (+ setup email, photo) with search \& server pagination|Automated + manual tests passed|
|3|Course assignments (4–6 rule) + exam slot CRUD|Automated HTTP tests pass (34 checks); manual test pending|
|4|Student branch selection, date sheet design, conflict check, save-once, print|Automated HTTP tests pass; manual test pending|
|5|Need Help requests, admin approve/reject, one-time unlocks|Automated HTTP tests pass (47-check journey); manual test pending|

## Tech stack

Next.js 16 (App Router, Server Actions) · TypeScript · Supabase (PostgreSQL + Auth via `@supabase/ssr`) ·
Tailwind CSS 4 · Zod · React Hook Form · Lucide · date-fns · Sonner · Nodemailer (Gmail SMTP).

## Requirements

* Node.js ≥ 20 (developed on 24.19), npm ≥ 10
* A Supabase project (free tier is fine)

## Setup

```bash
npm install
cp .env.example .env.local      # then fill in the values (see below)
```

1. **Database schema** — Supabase Dashboard → SQL Editor → run `supabase/schema.sql`, then `supabase/migration-phase3-5.sql`.
(`schema.sql` drops and recreates all ExamSlot tables; the migration adds the max-6 trigger, the atomic
`save\_date\_sheet` function and the slot/request search views.)
2. **Disable public sign-up** — Dashboard → Authentication → Sign In / Providers → turn off
*Allow new users to sign up* → Save. (Students must not self-register; admin-created accounts still work.)
3. **Seed demo data** — `npm run seed` (wipes ExamSlot data and `\*@examslot.test` users, then recreates them).
4. **Run** — `npm run dev` → http://localhost:3000

Other scripts: `npm run lint`, `npm run typecheck`, `npm run build`, `npm start`.

## Environment variables

|Variable|Where used|Notes|
|-|-|-|
|`NEXT\_PUBLIC\_SUPABASE\_URL`|server + proxy|Project URL|
|`NEXT\_PUBLIC\_SUPABASE\_ANON\_KEY`|server + proxy|Public anon key; only used for auth cookies|
|`SUPABASE\_SERVICE\_ROLE\_KEY`|**server only**|Bypasses RLS; never sent to the browser (`server-only` import guard)|
|`APP\_URL`|server|Base URL for password links|
|`SMTP\_HOST`, `SMTP\_PORT`, `SMTP\_USER`, `SMTP\_PASS`, `MAIL\_FROM`|server|Gmail SMTP with an App Password. Empty → development fallback|
|`SEED\_DEMO\_PASSWORD`|seed script|Password given to seeded demo accounts|

## Demo credentials (seed data, local/demo only)

Password for all accounts below = value of `SEED\_DEMO\_PASSWORD` (demo value: `ExamSlot@2026`).

|Role|Email|Notes|
|-|-|-|
|Admin|`admin@examslot.test`||
|Student|`ali@examslot.test`|4 courses, main demo student|
|Student|`sara@examslot.test`|5 courses|
|Student|`usman@examslot.test`|6 courses (maximum)|
|Student|`ayesha@examslot.test`|2 courses → "assignment incomplete"|
|Student|`bilal@examslot.test`|**No password yet** — `npm run seed` prints his single-use setup link|

Seed also creates 4 branches (LHR, KHI, ISB active; QTA inactive), 8 courses and 16 future exam slots
(2 per course; CS101 day+7 09:00–12:00 deliberately overlaps MTH101 day+7 10:00–13:00 for the conflict demo).

## Security design

* **Passwords** are hashed by Supabase Auth (bcrypt); the app never stores or emails a password.
* **Sessions**: HTTP-only cookies managed by `@supabase/ssr`; `src/proxy.ts` refreshes the session and
redirects signed-out users to `/login`.
* **Authorization**: every admin page/layout calls `requireAdmin()`, every student page `requireStudent()`;
server actions call `assertRole()` (throws instead of redirecting). Students hitting `/admin` are sent to `/student`.
* **Database access**: RLS is enabled on every table with **no policies**, and all privileges are revoked from
the `anon`/`authenticated` roles, so the public key can read or write nothing. All queries run in server code
with the service-role key *after* session + role + ownership checks. Queries use the Supabase query builder
(parameterised) — no string-built SQL.
* **Validation**: Zod on every server action; database CHECK/UNIQUE/FK constraints as the last line of defence.
* **XSS**: React escapes all rendered values; the email templates HTML-escape user data.

## Decisions \& assumptions

|Topic|Decision|
|-|-|
|Account setup email (PDF 4.3)|On student creation, a 32-byte random token is generated; only its SHA-256 hash is stored in `auth\_tokens` with `expires\_at = now + 24h`. The link `/setup-password?token=…` is emailed. Using it atomically sets `used\_at` (single use) and sets the password through Supabase Auth Admin. Issuing a new link invalidates older unused links.|
|Forgot password (PDF 5.1)|Same token mechanism (`/reset-password`). The response is identical whether or not the email exists, to avoid account enumeration.|
|Email delivery|Gmail SMTP via Nodemailer. **Development fallback** when SMTP is not configured: the email (including link) is printed to the server console; expiry and single-use rules are unchanged. The link is never shown in the browser for forgot-password.|
|Student creation (PDF 4.3)|Login account (no password) → profile → student record → setup email. Supabase Auth and table inserts cannot share one SQL transaction, so a failure after the login exists deletes it again (compensating rollback, cascades). Email and registration number are checked for uniqueness on the server (case-insensitive) and enforced by UNIQUE constraints.|
|Student deletion|Allowed with confirmation; deleting the login cascades to profile, assignments, date sheet and requests.|
|Profile photo (optional)|JPEG/PNG/WebP ≤ 1 MB, uploaded via `POST /api/admin/students/:id/photo` (admin only) to a **private** Storage bucket; shown only through 1-hour signed URLs.|
|Resend setup email|Admin can re-send; a new link invalidates any older unused link.|
|Branch / course deletion|Blocked while in use (students, assignments or slots reference it); deactivation is offered instead.|
|Assignment changes|Add/remove only while the 4–6 rule stays valid (remove is blocked at 4: add the replacement first). Max 6 is also a DB trigger. After a date sheet is saved, assignment changes are blocked until a date-sheet-change request is approved.|
|Exam slots chosen by students|Protected: cannot be edited or deleted (server check + FK `ON DELETE RESTRICT`).|
|Date sheet save|Server re-validates: branch chosen, 4–6 courses, exactly one admin-created future slot per assigned course, no same-date overlap (`a.start < b.end AND b.start < a.end`; back-to-back allowed). Written atomically by the `save\_date\_sheet` DB function, which also enforces save-once.|
|One-time unlock|Approval sets only the matching flag (`students.branch\_change\_unlocked` or `date\_sheets.edit\_unlocked`). Using it clears the flag and marks the request `consumed\_at`. A request can be decided only while pending. Students can only request a change for something they already saved.|
|Password policy|8–72 characters, at least one letter and one number.|
|Exam slot end time|**Required** (PDF says optional) so the overlap check is unambiguous; DB enforces `end\_time > start\_time`.|
|Branch safe-delete (PDF 4.1)|Deleting a branch chosen by any student is **blocked** (FK `ON DELETE RESTRICT` + friendly message); the admin can mark it inactive instead.|
|Slot protection (PDF 4.5)|Deleting a slot chosen by any student is **blocked** (composite FK `ON DELETE RESTRICT`).|
|Assignments after date-sheet save (PDF 4.4)|Blocked unless the student has an approved, unused date-sheet-change request.|
|Unlock timing (PDF 5.5)|An approval takes effect immediately (therefore also on the next login) and is consumed on first use.|
|Timezone|Dates/times are Pakistan local time (Asia/Karachi).|
|Team size / duration|2 members, 3 hours (blank in the PDF).|

## Evaluation criteria coverage (PDF §11)

|#|Criterion (marks)|Where it lives|Evidence|
|-|-|-|-|
|1|Admin CRUD with full student info (15)|`/admin/branches`, `/admin/courses`, `/admin/students` (+ `/new`, `/\[id]`, `/\[id]/edit`)|All 19 student fields in 3 groups; unique code/email/reg. no.; safe delete; manual + automated tests|
|2|Email based password setup and login (10)|`src/lib/tokens.ts`, `src/lib/email.ts`, `/setup-password`, `/reset-password`, `/forgot-password`|Real Gmail delivery verified; hashed, single-use, 24h tokens|
|3|Course assignment 4–6 rule (8)|`/admin/assignments`, `src/features/assignments/actions.ts`, DB trigger|Exactly 4/5/6 OK; 7th, duplicate, below-4 removal rejected; locked after save|
|4|Exam schedule CRUD with validation (10)|`/admin/slots`, `src/features/slots/actions.ts`|Past / end ≤ start / duplicate rejected; chosen slots protected|
|5|Search + server-side pagination (7)|`src/lib/list.ts` (`paginate`) used by all 6 admin lists|`page`/`pageSize` in URL \& API; filtered totals; only one page fetched|
|6|One-time branch selection + page flow (8)|`/student/select-branch`, `selectBranch` (conditional UPDATE)|Second call rejected; page never reappears; one unlock per approval|
|7|Slot selection, conflict check, locking (10)|`/student/date-sheet`, `saveDateSheet`, DB `save\_date\_sheet()`|Conflict blocked in UI + server; forged/missing slots rejected; save once|
|8|Date sheet view and print (5)|`/student/date-sheet/view`, print CSS in `globals.css`|All PDF fields, sorted by date/time, `window.print()`|
|9|Need Help + approve/reject + one-time unlock (10)|`/student/requests`, `/admin/requests`, `decideRequest`|One pending per type; filters; remark; unlock consumed after use|
|10|Responsive design (7)|Tailwind layouts; tables scroll inside cards; nav becomes tab bar|Admin + student pages measured at 360 px (no page overflow)|
|11|Security, validation, code quality (5)|`src/lib/auth.ts`, `src/proxy.ts`, Zod schemas, RLS + revoked grants|Students get 403/"not allowed" on every admin action; anon key reads nothing|
|12|Presentation, documentation, demo (5)|This README (setup, env, ERD, diagrams, assumptions, demo script)|—|

Bonus features (§11 bonus) are intentionally **not** implemented.

## Architecture

```mermaid
flowchart LR
  B\[Browser<br/>React client components] -- "Server Actions / page requests<br/>(session cookie)" --> N\[Next.js server<br/>proxy.ts + pages + actions]
  N -- "requireAdmin / requireStudent / assertRole<br/>Zod validation" --> N
  N -- "service-role key<br/>(server only)" --> DB\[(Supabase Postgres<br/>constraints, trigger,<br/>save\_date\_sheet())]
  N -- "sign in / sessions" --> AU\[Supabase Auth<br/>bcrypt passwords]
  N -- "setup / reset links" --> SM\[Gmail SMTP]
  N -- "signed URLs" --> ST\[(Private Storage<br/>student photos)]
  B -. "anon key: blocked by RLS + revoked grants" .-> DB
```

## Student journey and one-time unlocks

```mermaid
flowchart TD
  A\[Admin creates student] --> E\[Setup email: single-use 24h link]
  E --> P\[Student sets password and logs in]
  P --> Q{Branch selected?}
  Q -- no --> SB\[Select active branch once]
  SB --> D
  Q -- yes --> D{4 to 6 courses?}
  D -- no --> X\[Assignment incomplete: blocked]
  D -- yes --> S{Date sheet saved?}
  S -- no --> DS\[Pick one slot per course<br/>conflict check UI + server]
  DS --> L\[Save: date sheet locked]
  S -- yes --> L
  L --> V\[View and print]
  L --> R\[Need Help request with reason]
  R --> AD{Admin decision}
  AD -- reject --> L
  AD -- approve date sheet --> U1\[edit\_unlocked = true] --> DS
  AD -- approve branch --> U2\[branch\_change\_unlocked = true] --> SB2\[Choose new branch once] --> L
```

## Database (ERD)

```mermaid
erDiagram
  AUTH\_USERS ||--|| PROFILES : "id"
  PROFILES ||--o| STUDENTS : "id"
  PROFILES ||--o{ AUTH\_TOKENS : "user\_id"
  BRANCHES ||--o{ STUDENTS : "branch\_id (restrict)"
  STUDENTS ||--o{ COURSE\_ASSIGNMENTS : "student\_id"
  COURSES ||--o{ COURSE\_ASSIGNMENTS : "course\_id (restrict)"
  COURSES ||--o{ EXAM\_SLOTS : "course\_id (restrict)"
  STUDENTS ||--o| DATE\_SHEETS : "student\_id (unique)"
  DATE\_SHEETS ||--o{ DATE\_SHEET\_SELECTIONS : "date\_sheet\_id"
  EXAM\_SLOTS ||--o{ DATE\_SHEET\_SELECTIONS : "(exam\_slot\_id, course\_id) restrict"
  STUDENTS ||--o{ CHANGE\_REQUESTS : "student\_id"

  PROFILES {
    uuid id PK
    user\_role role
    text full\_name
    text email UK
  }
  BRANCHES {
    uuid id PK
    text name
    text code UK
    text city
    text address
    text contact\_number
    record\_status status
  }
  COURSES {
    uuid id PK
    text course\_code UK
    text title
    int credit\_hours
    text department
    record\_status status
  }
  STUDENTS {
    uuid id PK
    text registration\_no UK
    text cnic
    date date\_of\_birth
    text program
    uuid branch\_id FK
    bool branch\_change\_unlocked
  }
  COURSE\_ASSIGNMENTS {
    uuid id PK
    uuid student\_id FK
    uuid course\_id FK
  }
  EXAM\_SLOTS {
    uuid id PK
    uuid course\_id FK
    date exam\_date
    time start\_time
    time end\_time
  }
  DATE\_SHEETS {
    uuid id PK
    uuid student\_id UK
    timestamptz saved\_at
    bool edit\_unlocked
  }
  DATE\_SHEET\_SELECTIONS {
    uuid id PK
    uuid date\_sheet\_id FK
    uuid course\_id FK
    uuid exam\_slot\_id FK
  }
  CHANGE\_REQUESTS {
    uuid id PK
    uuid student\_id FK
    request\_type request\_type
    text reason
    request\_status status
    text admin\_remark
    timestamptz consumed\_at
  }
  AUTH\_TOKENS {
    uuid id PK
    uuid user\_id FK
    text token\_hash UK
    token\_purpose purpose
    timestamptz expires\_at
    timestamptz used\_at
  }
```

Also: views `student\_directory`, `slot\_directory`, `request\_directory` (server-side search/pagination);
trigger `course\_assignments\_max6`; function `save\_date\_sheet(student, slots\[])` (atomic save-once).

Key constraints: unique email / registration no. / branch code / course code; `unique(student\_id, course\_id)`
on assignments; `unique(course\_id, exam\_date, start\_time)` and `check(end\_time > start\_time)` on slots;
`unique(date\_sheet\_id, course\_id)` on selections; partial unique index = one *pending* request per type per student.

## Five-minute demo

1. Admin (`admin@examslot.test`): **Assignments** → Ayesha shows "Assignment incomplete"; add 2 courses → Complete; try a 7th on Usman → rejected.
2. **Exam slots** → add a future slot; try a past date / end ≤ start / duplicate → rejected.
3. Student `ali@examslot.test`: first login → **select branch** (once) → Lahore.
4. **Date sheet**: pick CS101 (day+7 09:00–12:00) and MTH101 (day+7 10:00–13:00) → conflict blocks saving; pick MTH101's other slot → **Save** → locked view → **Print Date Sheet**.
5. **Need help** → request date sheet change; admin **Requests** → Approve with remark → Ali edits once → locked again.
6. Repeat with a branch change request → Ali changes branch once → locked again. A rejected request changes nothing.

## Known limitations

* Hosted on Vercel (production) with the Supabase project above; local and hosted share one database, so `npm run seed` resets both.
* The PDF expects commits from **all** team members.
* Exam times use Pakistan time (Asia/Karachi).
* Real email requires Gmail SMTP credentials in `.env.local`; otherwise the console fallback is used.

