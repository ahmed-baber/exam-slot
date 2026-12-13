"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertRole } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { forbidden, type ActionResult } from "@/lib/action-result";
import { MAX_COURSES, MIN_COURSES } from "./rules";

const ids = z.object({ studentId: z.uuid(), courseId: z.uuid() });

async function isAdmin() {
  try {
    await assertRole("admin");
    return true;
  } catch {
    return false;
  }
}

/** PDF 4.4: after a saved date sheet, changes are blocked unless a date-sheet-change unlock is active. */
async function lockedReason(studentId: string) {
  const { data } = await createAdminClient().from("date_sheets").select("edit_unlocked").eq("student_id", studentId).maybeSingle();
  return data && !data.edit_unlocked
    ? "This student has saved a date sheet. Assignments are locked unless a date sheet change request is approved."
    : null;
}

async function currentCount(studentId: string) {
  const { count } = await createAdminClient()
    .from("course_assignments")
    .select("id", { count: "exact", head: true })
    .eq("student_id", studentId);
  return count ?? 0;
}

function refresh(studentId: string) {
  revalidatePath("/admin/assignments");
  revalidatePath(`/admin/assignments/${studentId}`);
}

export async function addAssignment(studentId: unknown, courseId: unknown): Promise<ActionResult> {
  if (!(await isAdmin())) return forbidden;
  const parsed = ids.safeParse({ studentId, courseId });
  if (!parsed.success) return { ok: false, error: "Invalid request." };
  const { studentId: sid, courseId: cid } = parsed.data;
  const db = createAdminClient();

  const { data: student } = await db.from("students").select("id").eq("id", sid).maybeSingle();
  if (!student) return { ok: false, error: "Student not found." };
  const { data: course } = await db.from("courses").select("course_code, status").eq("id", cid).maybeSingle();
  if (!course) return { ok: false, error: "Course not found." };
  if (course.status !== "active") return { ok: false, error: `${course.course_code} is inactive and cannot be assigned.` };

  const locked = await lockedReason(sid);
  if (locked) return { ok: false, error: locked };
  if ((await currentCount(sid)) >= MAX_COURSES) return { ok: false, error: `A student can have at most ${MAX_COURSES} courses.` };

  const { error } = await db.from("course_assignments").insert({ student_id: sid, course_id: cid });
  if (error?.code === "23505") return { ok: false, error: `${course.course_code} is already assigned to this student.` };
  if (error?.code === "23514") return { ok: false, error: `A student can have at most ${MAX_COURSES} courses.` };
  if (error) return { ok: false, error: "Could not add the course. Please try again." };
  refresh(sid);
  return { ok: true, message: `${course.course_code} assigned.` };
}

export async function removeAssignment(studentId: unknown, courseId: unknown): Promise<ActionResult> {
  if (!(await isAdmin())) return forbidden;
  const parsed = ids.safeParse({ studentId, courseId });
  if (!parsed.success) return { ok: false, error: "Invalid request." };
  const { studentId: sid, courseId: cid } = parsed.data;
  const db = createAdminClient();

  const locked = await lockedReason(sid);
  if (locked) return { ok: false, error: locked };
  const count = await currentCount(sid);
  if (count <= MIN_COURSES)
    return {
      ok: false,
      error: `A student must keep at least ${MIN_COURSES} courses. Add the replacement course first, then remove this one.`,
    };

  const { data, error } = await db
    .from("course_assignments")
    .delete()
    .eq("student_id", sid)
    .eq("course_id", cid)
    .select("id")
    .maybeSingle();
  if (error) return { ok: false, error: "Could not remove the course. Please try again." };
  if (!data) return { ok: false, error: "This course is not assigned to the student." };
  // An unlocked date sheet keeps no selection for a course that is no longer assigned.
  await db.from("date_sheet_selections").delete().eq("student_id", sid).eq("course_id", cid);
  refresh(sid);
  return { ok: true, message: "Course removed." };
}
