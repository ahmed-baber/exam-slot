import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { MAX_COURSES, MIN_COURSES } from "@/features/assignments/rules";
import { isFutureSlot } from "@/lib/time";

export type Course = { id: string; course_code: string; title: string; credit_hours: number };
export type Slot = { id: string; course_id: string; exam_date: string; start_time: string; end_time: string };

/**
 * Everything the student panel needs, always loaded for the signed-in user id
 * from the session (never from the URL or the client) — students only see their own data.
 */
export async function getStudentState(userId: string) {
  const db = createAdminClient();
  const [{ data: s }, { data: profile }, { data: assigned }, { data: sheet }] = await Promise.all([
    db.from("students").select("*, branches(id, code, name, city, address)").eq("id", userId).single(),
    db.from("profiles").select("full_name, email").eq("id", userId).single(),
    db.from("course_assignments").select("courses(id, course_code, title, credit_hours)").eq("student_id", userId),
    db
      .from("date_sheets")
      .select("id, saved_at, edit_unlocked, date_sheet_selections(course_id, exam_slots(id, course_id, exam_date, start_time, end_time))")
      .eq("student_id", userId)
      .maybeSingle(),
  ]);
  if (!s || !profile) throw new Error("Student record not found");

  const courses = ((assigned ?? []) as unknown as { courses: Course }[])
    .map((a) => a.courses)
    .sort((a, b) => a.course_code.localeCompare(b.course_code));
  const selections = ((sheet?.date_sheet_selections ?? []) as unknown as { course_id: string; exam_slots: Slot }[]).map((x) => x.exam_slots);
  const count = courses.length;

  return {
    profile: { ...profile, ...(s as Record<string, unknown>) } as typeof profile & StudentFields,
    branch: s.branches as unknown as { id: string; code: string; name: string; city: string; address: string } | null,
    branchUnlocked: !!s.branch_change_unlocked,
    courses,
    assignmentComplete: count >= MIN_COURSES && count <= MAX_COURSES,
    sheet: sheet ? { id: sheet.id, saved_at: sheet.saved_at, edit_unlocked: sheet.edit_unlocked } : null,
    selections,
  };
}

/** Admin-created future slots for the given courses (PDF 5.3: only slots for assigned courses). */
export async function slotsForCourses(courseIds: string[]) {
  if (!courseIds.length) return [];
  const { data } = await createAdminClient()
    .from("exam_slots")
    .select("id, course_id, exam_date, start_time, end_time")
    .in("course_id", courseIds)
    .order("exam_date")
    .order("start_time");
  return ((data ?? []) as Slot[]).filter((s) => isFutureSlot(s.exam_date, s.start_time));
}

type StudentFields = {
  phone: string;
  cnic: string;
  date_of_birth: string;
  gender: string;
  address: string;
  guardian_name: string;
  guardian_cnic: string;
  guardian_occupation: string;
  guardian_contact: string;
  emergency_contact: string;
  registration_no: string;
  program: string;
  semester: number;
  session: string;
  previous_qualification: string;
  previous_institute: string;
  previous_marks: string;
};
