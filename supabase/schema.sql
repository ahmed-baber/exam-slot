-- ExamSlot database schema (Supabase / PostgreSQL)
-- Run in the Supabase SQL editor (Dashboard → SQL Editor → paste → Run).
-- Re-runnable: drops and recreates all ExamSlot objects (NOT auth.users).

-- ---------------------------------------------------------------------------
-- Reset
-- ---------------------------------------------------------------------------
drop table if exists public.auth_tokens cascade;
drop table if exists public.change_requests cascade;
drop table if exists public.date_sheet_selections cascade;
drop table if exists public.date_sheets cascade;
drop table if exists public.exam_slots cascade;
drop table if exists public.course_assignments cascade;
drop table if exists public.students cascade;
drop table if exists public.courses cascade;
drop table if exists public.branches cascade;
drop table if exists public.profiles cascade;
drop type if exists public.user_role cascade;
drop type if exists public.record_status cascade;
drop type if exists public.request_type cascade;
drop type if exists public.request_status cascade;
drop type if exists public.token_purpose cascade;

create extension if not exists pgcrypto;

create type public.user_role as enum ('admin', 'student');
create type public.record_status as enum ('active', 'inactive');
create type public.request_type as enum ('branch_change', 'date_sheet_change');
create type public.request_status as enum ('pending', 'approved', 'rejected');
create type public.token_purpose as enum ('setup', 'reset');

-- ---------------------------------------------------------------------------
-- Profiles: one row per auth user, carries the role
-- ---------------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  role        public.user_role not null default 'student',
  full_name   text not null check (char_length(full_name) between 2 and 120),
  email       text not null unique check (email = lower(email)),
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Branches (PDF 4.1) — code unique
-- ---------------------------------------------------------------------------
create table public.branches (
  id              uuid primary key default gen_random_uuid(),
  name            text not null check (char_length(name) between 2 and 120),
  code            text not null unique check (code = upper(code) and char_length(code) between 2 and 20),
  city            text not null,
  address         text not null,
  contact_number  text not null,
  status          public.record_status not null default 'active',
  created_at      timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Courses (PDF 4.2) — course_code unique
-- ---------------------------------------------------------------------------
create table public.courses (
  id            uuid primary key default gen_random_uuid(),
  course_code   text not null unique check (course_code = upper(course_code) and char_length(course_code) between 2 and 20),
  title         text not null check (char_length(title) between 2 and 160),
  credit_hours  smallint not null check (credit_hours between 1 and 6),
  department    text not null,
  status        public.record_status not null default 'active',
  created_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Students (PDF 4.3) — personal / guardian / academic + branch lock state
-- branch_id ON DELETE RESTRICT: a branch chosen by a student cannot be hard-deleted (PDF 4.1)
-- ---------------------------------------------------------------------------
create table public.students (
  id                      uuid primary key references public.profiles (id) on delete cascade,
  -- personal (full_name + email live in profiles)
  phone                   text not null,
  cnic                    text not null,
  date_of_birth           date not null check (date_of_birth < current_date),
  gender                  text not null check (gender in ('male', 'female', 'other')),
  address                 text not null,
  photo_url               text,
  -- parent / guardian
  guardian_name           text not null,
  guardian_cnic           text not null,
  guardian_occupation     text not null,
  guardian_contact        text not null,
  emergency_contact       text not null,
  -- academic
  registration_no         text not null unique,
  program                 text not null,
  semester                smallint not null check (semester between 1 and 12),
  session                 text not null,
  previous_qualification  text not null,
  previous_institute      text not null,
  previous_marks          text not null,
  -- exam branch (PDF 5.2): selectable once; approved request grants one more selection
  branch_id               uuid references public.branches (id) on delete restrict,
  branch_selected_at      timestamptz,
  branch_change_unlocked  boolean not null default false,
  created_at              timestamptz not null default now()
);
create index students_branch_idx on public.students (branch_id);

-- ---------------------------------------------------------------------------
-- Course assignments (PDF 4.4) — no duplicate course per student
-- ---------------------------------------------------------------------------
create table public.course_assignments (
  id          uuid primary key default gen_random_uuid(),
  student_id  uuid not null references public.students (id) on delete cascade,
  course_id   uuid not null references public.courses (id) on delete restrict,
  created_at  timestamptz not null default now(),
  unique (student_id, course_id)
);
create index course_assignments_course_idx on public.course_assignments (course_id);

-- ---------------------------------------------------------------------------
-- Exam slots (PDF 4.5) — end after start, no duplicate slot for the same course
-- (future-date rule is checked in the server action, because "now" moves)
-- ---------------------------------------------------------------------------
create table public.exam_slots (
  id          uuid primary key default gen_random_uuid(),
  course_id   uuid not null references public.courses (id) on delete restrict,
  exam_date   date not null,
  start_time  time not null,
  end_time    time not null,
  created_at  timestamptz not null default now(),
  check (end_time > start_time),
  unique (course_id, exam_date, start_time),
  unique (id, course_id) -- target for composite FK below
);
create index exam_slots_date_idx on public.exam_slots (exam_date, start_time);

-- ---------------------------------------------------------------------------
-- Date sheets (PDF 5.3 / 5.4) — one per student, saved once
-- ---------------------------------------------------------------------------
create table public.date_sheets (
  id             uuid primary key default gen_random_uuid(),
  student_id     uuid not null unique references public.students (id) on delete cascade,
  saved_at       timestamptz not null default now(),
  edit_unlocked  boolean not null default false
);

-- One selected slot per assigned course. Composite FK guarantees the slot
-- belongs to that course; ON DELETE RESTRICT protects chosen slots (PDF 4.5).
create table public.date_sheet_selections (
  id             uuid primary key default gen_random_uuid(),
  date_sheet_id  uuid not null references public.date_sheets (id) on delete cascade,
  student_id     uuid not null references public.students (id) on delete cascade,
  course_id      uuid not null references public.courses (id) on delete restrict,
  exam_slot_id   uuid not null,
  unique (date_sheet_id, course_id),
  foreign key (exam_slot_id, course_id) references public.exam_slots (id, course_id) on delete restrict
);
create index date_sheet_selections_slot_idx on public.date_sheet_selections (exam_slot_id);

-- ---------------------------------------------------------------------------
-- Change requests (PDF 4.6 / 5.5) — one pending request per type per student
-- ---------------------------------------------------------------------------
create table public.change_requests (
  id            uuid primary key default gen_random_uuid(),
  student_id    uuid not null references public.students (id) on delete cascade,
  request_type  public.request_type not null,
  reason        text not null check (char_length(reason) between 10 and 1000),
  status        public.request_status not null default 'pending',
  admin_remark  text check (admin_remark is null or char_length(admin_remark) <= 500),
  decided_at    timestamptz,
  consumed_at   timestamptz,
  created_at    timestamptz not null default now()
);
create unique index change_requests_one_pending_per_type
  on public.change_requests (student_id, request_type) where status = 'pending';
create index change_requests_status_idx on public.change_requests (status, request_type, created_at desc);

-- ---------------------------------------------------------------------------
-- Password setup / reset tokens (PDF 4.3) — only SHA-256 hash stored,
-- time-limited (expires_at) and single-use (used_at)
-- ---------------------------------------------------------------------------
create table public.auth_tokens (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  token_hash  text not null unique,
  purpose     public.token_purpose not null,
  expires_at  timestamptz not null,
  used_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index auth_tokens_user_idx on public.auth_tokens (user_id);

-- ---------------------------------------------------------------------------
-- Row Level Security: the browser never queries tables directly.
-- RLS is enabled with NO policies, so the public anon/authenticated keys can
-- read/write nothing. All data access happens in server code using the
-- service-role key AFTER session + role + ownership checks.
-- ---------------------------------------------------------------------------
alter table public.profiles              enable row level security;
alter table public.branches              enable row level security;
alter table public.courses               enable row level security;
alter table public.students              enable row level security;
alter table public.course_assignments    enable row level security;
alter table public.exam_slots            enable row level security;
alter table public.date_sheets           enable row level security;
alter table public.date_sheet_selections enable row level security;
alter table public.change_requests       enable row level security;
alter table public.auth_tokens           enable row level security;

-- Explicit privileges (independent of the project's "auto-expose tables" setting):
-- public roles get nothing; only the server's service role can touch the data.
revoke all on all tables in schema public from anon, authenticated;
grant all on all tables in schema public to service_role;

-- ---------------------------------------------------------------------------
-- Student directory view (PDF 4.3 / 4.7): one row per student with profile,
-- branch and course count, so admin search over name / email / registration
-- number and server-side pagination run in a single query.
-- security_invoker = true: the view obeys the caller's privileges (anon gets nothing).
-- ---------------------------------------------------------------------------
drop view if exists public.student_directory;
create view public.student_directory with (security_invoker = true) as
select
  s.id,
  p.full_name,
  p.email,
  s.registration_no,
  s.program,
  s.semester,
  s.session,
  s.branch_id,
  b.code as branch_code,
  b.name as branch_name,
  (select count(*) from public.course_assignments ca where ca.student_id = s.id)::int as course_count,
  exists (select 1 from public.date_sheets ds where ds.student_id = s.id) as date_sheet_saved,
  s.created_at
from public.students s
join public.profiles p on p.id = s.id
left join public.branches b on b.id = s.branch_id;

revoke all on public.student_directory from anon, authenticated;
grant select on public.student_directory to service_role;
