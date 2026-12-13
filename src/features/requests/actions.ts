"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertRole } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { forbidden, type ActionResult } from "@/lib/action-result";

const schema = z.object({
  id: z.uuid(),
  decision: z.enum(["approved", "rejected"]),
  remark: z.string().trim().max(500, "At most 500 characters").optional(),
});

/**
 * Approve / reject (PDF 4.6, 5.5). Only pending requests can be decided (conditional
 * update), so a finalized request is never decided twice. Approval sets ONLY the
 * matching one-time unlock; rejection changes nothing else.
 */
export async function decideRequest(input: unknown): Promise<ActionResult> {
  try {
    await assertRole("admin");
  } catch {
    return forbidden;
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { id, decision, remark } = parsed.data;
  const db = createAdminClient();

  const { data: req } = await db.from("change_requests").select("student_id, request_type, status").eq("id", id).maybeSingle();
  if (!req) return { ok: false, error: "Request not found." };
  if (req.status !== "pending") return { ok: false, error: `This request was already ${req.status}.` };

  if (decision === "approved" && req.request_type === "date_sheet_change") {
    const { data: sheet } = await db.from("date_sheets").select("id").eq("student_id", req.student_id).maybeSingle();
    if (!sheet) return { ok: false, error: "The student has no saved date sheet to unlock." };
  }

  const { data: updated } = await db
    .from("change_requests")
    .update({ status: decision, admin_remark: remark || null, decided_at: new Date().toISOString() })
    .eq("id", id)
    .eq("status", "pending")
    .select("id")
    .maybeSingle();
  if (!updated) return { ok: false, error: "This request was already decided." };

  if (decision === "approved") {
    const { error } =
      req.request_type === "branch_change"
        ? await db.from("students").update({ branch_change_unlocked: true }).eq("id", req.student_id)
        : await db.from("date_sheets").update({ edit_unlocked: true }).eq("student_id", req.student_id);
    if (error) {
      await db.from("change_requests").update({ status: "pending", decided_at: null, admin_remark: null }).eq("id", id);
      return { ok: false, error: "Could not unlock. Please try again." };
    }
  }
  revalidatePath("/admin/requests");
  return {
    ok: true,
    message:
      decision === "approved"
        ? `Approved. The student can now ${req.request_type === "branch_change" ? "change their branch" : "edit their date sheet"} once.`
        : "Request rejected. Nothing was changed.",
  };
}
