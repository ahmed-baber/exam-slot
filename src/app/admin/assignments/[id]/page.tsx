import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Lock } from "lucide-react";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { MAX_COURSES, MIN_COURSES } from "@/features/assignments/rules";
import { AssignmentButton } from "@/features/assignments/assignment-buttons";
import { AssignmentBadge } from "@/features/assignments/badge";
import { Alert } from "@/components/ui";

export const metadata = { title: "Manage assignments" };

type Course = { id: string; course_code: string; title: string; credit_hours: number; department: string };

export default async function ManageAssignmentsPage({ params }: PageProps<"/admin/assignments/[id]">) {
  await requireAdmin();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const db = createAdminClient();

  const [{ data: student }, { data: assigned }, { data: active }, { data: sheet }] = await Promise.all([
    db.from("student_directory").select("id, full_name, registration_no, program").eq("id", id).maybeSingle(),
    db.from("course_assignments").select("courses(id, course_code, title, credit_hours, department)").eq("student_id", id),
    db.from("courses").select("id, course_code, title, credit_hours, department").eq("status", "active").order("course_code"),
    db.from("date_sheets").select("edit_unlocked").eq("student_id", id).maybeSingle(),
  ]);
  if (!student) notFound();

  const assignedCourses = ((assigned ?? []) as unknown as { courses: Course }[])
    .map((a) => a.courses)
    .sort((a, b) => a.course_code.localeCompare(b.course_code));
  const assignedIds = new Set(assignedCourses.map((c) => c.id));
  const available = ((active ?? []) as Course[]).filter((c) => !assignedIds.has(c.id));
  const count = assignedCourses.length;
  const locked = !!sheet && !sheet.edit_unlocked;

  return (
    <div className="flex max-w-5xl flex-col gap-5">
      <Link href="/admin/assignments" className="inline-flex w-fit items-center gap-1 text-sm text-brand-700 hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden /> All students
      </Link>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">{student.full_name}</h1>
          <p className="text-sm text-slate-600">
            <span className="font-mono">{student.registration_no}</span> · {student.program}
          </p>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <span className="font-medium">
            {count} of {MIN_COURSES}–{MAX_COURSES} courses
          </span>
          <AssignmentBadge count={count} />
        </div>
      </div>

      {locked && (
        <Alert kind="info">
          <span className="inline-flex items-center gap-1 font-medium">
            <Lock className="h-4 w-4" aria-hidden /> Date sheet saved — assignments are locked.
          </span>{" "}
          They can change again only after the admin approves the student&apos;s date sheet change request.
        </Alert>
      )}
      {!locked && count < MIN_COURSES && (
        <Alert kind="error">
          Assignment incomplete: add {MIN_COURSES - count} more course(s). The student cannot design a date sheet until then.
        </Alert>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <h2 className="border-b border-slate-200 px-5 py-3 text-sm font-semibold">Assigned courses ({count})</h2>
          {count === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-slate-500">No courses assigned yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {assignedCourses.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <p className="font-mono text-sm font-semibold">{c.course_code}</p>
                    <p className="truncate text-sm text-slate-600">
                      {c.title} · {c.credit_hours} cr
                    </p>
                  </div>
                  <AssignmentButton studentId={id} courseId={c.id} mode="remove" disabled={locked || count <= MIN_COURSES} />
                </li>
              ))}
            </ul>
          )}
          {!locked && count <= MIN_COURSES && count > 0 && (
            <p className="border-t border-slate-100 px-5 py-2 text-xs text-slate-500">
              Minimum {MIN_COURSES} courses: add a replacement before removing one.
            </p>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <h2 className="border-b border-slate-200 px-5 py-3 text-sm font-semibold">Available active courses ({available.length})</h2>
          {available.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-slate-500">All active courses are already assigned.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {available.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <p className="font-mono text-sm font-semibold">{c.course_code}</p>
                    <p className="truncate text-sm text-slate-600">
                      {c.title} · {c.department}
                    </p>
                  </div>
                  <AssignmentButton studentId={id} courseId={c.id} mode="add" disabled={locked || count >= MAX_COURSES} />
                </li>
              ))}
            </ul>
          )}
          {!locked && count >= MAX_COURSES && (
            <p className="border-t border-slate-100 px-5 py-2 text-xs text-slate-500">Maximum {MAX_COURSES} courses reached.</p>
          )}
        </section>
      </div>
    </div>
  );
}
