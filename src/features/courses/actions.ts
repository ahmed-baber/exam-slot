"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertRole } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { dbFailure, forbidden, zodFailure, type ActionResult } from "@/lib/action-result";
import { courseSchema } from "./schema";

const idSchema = z.uuid();
const UNIQUE = { unique: "A course with this code already exists.", uniqueField: "course_code" };

async function isAdmin() {
  try {
    await assertRole("admin");
    return true;
  } catch {
    return false;
  }
}

export async function createCourse(input: unknown): Promise<ActionResult> {
  if (!(await isAdmin())) return forbidden;
  const parsed = courseSchema.safeParse(input);
  if (!parsed.success) return zodFailure(parsed.error);

  const { error } = await createAdminClient().from("courses").insert(parsed.data);
  if (error) return dbFailure(error, UNIQUE);
  revalidatePath("/admin/courses");
  return { ok: true, message: `Course ${parsed.data.course_code} created.` };
}

export async function updateCourse(id: unknown, input: unknown): Promise<ActionResult> {
  if (!(await isAdmin())) return forbidden;
  const parsedId = idSchema.safeParse(id);
  const parsed = courseSchema.safeParse(input);
  if (!parsedId.success) return { ok: false, error: "Invalid course." };
  if (!parsed.success) return zodFailure(parsed.error);

  const { data, error } = await createAdminClient()
    .from("courses")
    .update(parsed.data)
    .eq("id", parsedId.data)
    .select("id")
    .maybeSingle();
  if (error) return dbFailure(error, UNIQUE);
  if (!data) return { ok: false, error: "Course not found." };
  revalidatePath("/admin/courses");
  return { ok: true, message: `Course ${parsed.data.course_code} updated.` };
}

/** Activate / deactivate: the safe alternative to deleting a course that is in use. */
export async function setCourseStatus(id: unknown, status: unknown): Promise<ActionResult> {
  if (!(await isAdmin())) return forbidden;
  const parsedId = idSchema.safeParse(id);
  const parsedStatus = z.enum(["active", "inactive"]).safeParse(status);
  if (!parsedId.success || !parsedStatus.success) return { ok: false, error: "Invalid request." };

  const { data, error } = await createAdminClient()
    .from("courses")
    .update({ status: parsedStatus.data })
    .eq("id", parsedId.data)
    .select("course_code")
    .maybeSingle();
  if (error) return dbFailure(error);
  if (!data) return { ok: false, error: "Course not found." };
  revalidatePath("/admin/courses");
  return { ok: true, message: `Course ${data.course_code} is now ${parsedStatus.data}.` };
}

/**
 * Safe delete: a course that is assigned to students or has exam slots is never
 * hard-deleted (it would orphan date sheets). The admin is told to deactivate it;
 * FK ON DELETE RESTRICT is the database backstop.
 */
export async function deleteCourse(id: unknown): Promise<ActionResult> {
  if (!(await isAdmin())) return forbidden;
  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, error: "Invalid course." };
  const db = createAdminClient();

  const [{ count: assigned }, { count: slots }] = await Promise.all([
    db.from("course_assignments").select("id", { count: "exact", head: true }).eq("course_id", parsedId.data),
    db.from("exam_slots").select("id", { count: "exact", head: true }).eq("course_id", parsedId.data),
  ]);
  if (assigned || slots) {
    return {
      ok: false,
      error: `Cannot delete: course is used by ${assigned ?? 0} assignment(s) and ${slots ?? 0} exam slot(s). Mark it inactive instead.`,
    };
  }

  const { data, error } = await db.from("courses").delete().eq("id", parsedId.data).select("course_code").maybeSingle();
  if (error) return dbFailure(error, { foreignKey: "Cannot delete: this course is in use. Mark it inactive instead." });
  if (!data) return { ok: false, error: "Course not found." };
  revalidatePath("/admin/courses");
  return { ok: true, message: `Course ${data.course_code} deleted.` };
}
