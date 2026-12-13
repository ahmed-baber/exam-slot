"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertRole } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { forbidden, type ActionResult } from "@/lib/action-result";
import { isFutureSlot, slotsOverlap } from "@/lib/time";
import { MAX_COURSES, MIN_COURSES } from "@/features/assignments/rules";

async function me() {
  try {
    return await assertRole("student"); // identity always from the session, never from the client
  } catch {
    return null;
  }
}

/**
 * One-time branch selection (PDF 5.2). The conditional UPDATE only succeeds when
 * no branch is set yet OR an approved branch-change unlock is active; it also
 * clears the unlock, so the second call is rejected by the database state itself.
 */
export async function selectBranch(branchId: unknown): Promise<ActionResult> {
  const user = await me();
  if (!user) return forbidden;
  const parsed = z.uuid().safeParse(branchId);
  if (!parsed.success) return { ok: false, error: "Invalid branch." };
  const db = createAdminClient();

  const { data: branch } = await db.from("branches").select("code, name, status").eq("id", parsed.data).maybeSingle();
  if (!branch || branch.status !== "active") return { ok: false, error: "Please choose an active branch." };

  const { data: before } = await db.from("students").select("branch_change_unlocked").eq("id", user.id).single();
  const { data, error } = await db
    .from("students")
    .update({ branch_id: parsed.data, branch_selected_at: new Date().toISOString(), branch_change_unlocked: false })
    .eq("id", user.id)
    .or("branch_id.is.null,branch_change_unlocked.eq.true")
    .select("id")
    .maybeSingle();
  if (error) return { ok: false, error: "Could not save your branch. Please try again." };
  if (!data) return { ok: false, error: "Your branch has already been selected. Raise a branch change request to change it." };

  if (before?.branch_change_unlocked) {
    await db
      .from("change_requests")
      .update({ consumed_at: new Date().toISOString() })
      .eq("student_id", user.id)
      .eq("request_type", "branch_change")
      .eq("status", "approved")
      .is("consumed_at", null);
  }
  revalidatePath("/student", "layout");
  return { ok: true, message: `Exam branch set to ${branch.name}.` };
}

/**
 * Save the date sheet (PDF 5.3/5.4). Server re-checks everything: branch chosen,
 * 4–6 assigned courses, exactly one admin-created future slot per assigned course,
 * no same-date overlaps. The DB function makes the write atomic and save-once.
 */
export async function saveDateSheet(slotIds: unknown): Promise<ActionResult> {
  const user = await me();
  if (!user) return forbidden;
  const parsed = z.array(z.uuid()).max(MAX_COURSES).safeParse(slotIds);
  if (!parsed.success) return { ok: false, error: "Invalid selection." };
  const db = createAdminClient();

  const [{ data: student }, { data: assigned }, { data: sheet }] = await Promise.all([
    db.from("students").select("branch_id").eq("id", user.id).single(),
    db.from("course_assignments").select("course_id").eq("student_id", user.id),
    db.from("date_sheets").select("edit_unlocked").eq("student_id", user.id).maybeSingle(),
  ]);
  if (!student?.branch_id) return { ok: false, error: "Select your exam branch first." };
  if (sheet && !sheet.edit_unlocked) return { ok: false, error: "Your date sheet is already saved and locked." };
  const courseIds = new Set((assigned ?? []).map((a) => a.course_id));
  if (courseIds.size < MIN_COURSES || courseIds.size > MAX_COURSES)
    return { ok: false, error: "Assignment incomplete: you need 4 to 6 assigned courses. Contact the administration." };

  const { data: slots } = await db
    .from("exam_slots")
    .select("id, course_id, exam_date, start_time, end_time, courses(course_code)")
    .in("id", parsed.data.length ? parsed.data : ["00000000-0000-0000-0000-000000000000"]);
  const chosen = slots ?? [];
  if (chosen.length !== parsed.data.length) return { ok: false, error: "One or more selected slots do not exist." };
  if (chosen.some((s) => !courseIds.has(s.course_id))) return { ok: false, error: "You can only choose slots for your assigned courses." };
  const perCourse = new Set(chosen.map((s) => s.course_id));
  if (perCourse.size !== chosen.length) return { ok: false, error: "Choose exactly one slot per course." };
  if (perCourse.size !== courseIds.size) return { ok: false, error: "Choose a slot for every assigned course before saving." };
  if (chosen.some((s) => !isFutureSlot(s.exam_date, s.start_time))) return { ok: false, error: "A selected slot is in the past." };

  for (let i = 0; i < chosen.length; i++)
    for (let j = i + 1; j < chosen.length; j++)
      if (slotsOverlap(chosen[i], chosen[j])) {
        const a = (chosen[i].courses as unknown as { course_code: string }).course_code;
        const b = (chosen[j].courses as unknown as { course_code: string }).course_code;
        return { ok: false, error: `Time conflict: ${a} and ${b} overlap on ${chosen[i].exam_date}. Choose different slots.` };
      }

  const { data: result, error } = await db.rpc("save_date_sheet", { p_student: user.id, p_slots: parsed.data });
  if (error) return { ok: false, error: "Could not save the date sheet. Please try again." };
  if (result === "LOCKED") return { ok: false, error: "Your date sheet is already saved and locked." };
  revalidatePath("/student", "layout");
  return { ok: true, message: "Date sheet saved." };
}

const requestSchema = z.object({
  request_type: z.enum(["branch_change", "date_sheet_change"], { message: "Choose a request type" }),
  reason: z.string().trim().min(10, "Please explain in at least 10 characters").max(1000),
});

/** Need Help request (PDF 5.5): reason required; one pending request per type. */
export async function createRequest(input: unknown): Promise<ActionResult> {
  const user = await me();
  if (!user) return forbidden;
  const parsed = requestSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) fieldErrors[String(i.path[0])] ??= i.message;
    return { ok: false, error: "Please fix the highlighted fields.", fieldErrors };
  }
  const db = createAdminClient();
  const { request_type, reason } = parsed.data;

  if (request_type === "branch_change") {
    const { data: s } = await db.from("students").select("branch_id, branch_change_unlocked").eq("id", user.id).single();
    if (!s?.branch_id) return { ok: false, error: "You have not selected a branch yet — select it directly." };
    if (s.branch_change_unlocked) return { ok: false, error: "Branch change is already unlocked. Choose your new branch." };
  } else {
    const { data: sheet } = await db.from("date_sheets").select("edit_unlocked").eq("student_id", user.id).maybeSingle();
    if (!sheet) return { ok: false, error: "You have not saved a date sheet yet." };
    if (sheet.edit_unlocked) return { ok: false, error: "Date sheet editing is already unlocked." };
  }

  const { error } = await db.from("change_requests").insert({ student_id: user.id, request_type, reason });
  if (error?.code === "23505") return { ok: false, error: "You already have a pending request of this type." };
  if (error) return { ok: false, error: "Could not submit the request. Please try again." };
  revalidatePath("/student/requests");
  return { ok: true, message: "Request submitted. The administration will review it." };
}
