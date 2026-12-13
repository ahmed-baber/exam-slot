"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertRole } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { dbFailure, forbidden, zodFailure, type ActionResult } from "@/lib/action-result";
import { isFutureSlot } from "@/lib/time";
import { slotSchema } from "./schema";

const idSchema = z.uuid();
const DUPLICATE = {
  unique: "This course already has a slot on that date at that start time.",
  uniqueField: "start_time",
  check: "End time must be after start time.",
};

async function isAdmin() {
  try {
    await assertRole("admin");
    return true;
  } catch {
    return false;
  }
}

async function selectedCount(slotId: string) {
  const { count } = await createAdminClient()
    .from("date_sheet_selections")
    .select("id", { count: "exact", head: true })
    .eq("exam_slot_id", slotId);
  return count ?? 0;
}

/** Shared server validation: schema, existing course, not in the past (PDF 4.5). */
async function validate(input: unknown) {
  const parsed = slotSchema.safeParse(input);
  if (!parsed.success) return { error: zodFailure(parsed.error) };
  const v = parsed.data;
  if (!isFutureSlot(v.exam_date, v.start_time))
    return { error: { ok: false, error: "Slot cannot be in the past.", fieldErrors: { exam_date: "Choose a future date and time" } } as ActionResult };
  const { data: course } = await createAdminClient().from("courses").select("id").eq("id", v.course_id).maybeSingle();
  if (!course) return { error: { ok: false, error: "Course not found.", fieldErrors: { course_id: "Course not found" } } as ActionResult };
  return { values: v };
}

export async function createSlot(input: unknown): Promise<ActionResult> {
  if (!(await isAdmin())) return forbidden;
  const res = await validate(input);
  if (res.error) return res.error;
  const { error } = await createAdminClient().from("exam_slots").insert(res.values);
  if (error) return dbFailure(error, DUPLICATE);
  revalidatePath("/admin/slots");
  return { ok: true, message: "Exam slot created." };
}

/** Slots already chosen by a student are protected: no edit, no delete (PDF 4.5). */
export async function updateSlot(id: unknown, input: unknown): Promise<ActionResult> {
  if (!(await isAdmin())) return forbidden;
  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, error: "Invalid slot." };
  const used = await selectedCount(parsedId.data);
  if (used) return { ok: false, error: `Cannot edit: ${used} student(s) have chosen this slot.` };
  const res = await validate(input);
  if (res.error) return res.error;
  const { data, error } = await createAdminClient().from("exam_slots").update(res.values).eq("id", parsedId.data).select("id").maybeSingle();
  if (error) return dbFailure(error, DUPLICATE);
  if (!data) return { ok: false, error: "Slot not found." };
  revalidatePath("/admin/slots");
  return { ok: true, message: "Exam slot updated." };
}

export async function deleteSlot(id: unknown): Promise<ActionResult> {
  if (!(await isAdmin())) return forbidden;
  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, error: "Invalid slot." };
  const used = await selectedCount(parsedId.data);
  if (used) return { ok: false, error: `Cannot delete: ${used} student(s) have chosen this slot.` };
  const { data, error } = await createAdminClient().from("exam_slots").delete().eq("id", parsedId.data).select("id").maybeSingle();
  if (error) return dbFailure(error, { foreignKey: "Cannot delete: a student has chosen this slot." });
  if (!data) return { ok: false, error: "Slot not found." };
  revalidatePath("/admin/slots");
  return { ok: true, message: "Exam slot deleted." };
}
