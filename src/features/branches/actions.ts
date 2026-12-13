"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertRole } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { dbFailure, forbidden, zodFailure, type ActionResult } from "@/lib/action-result";
import { branchSchema } from "./schema";

const idSchema = z.uuid();
const UNIQUE = { unique: "A branch with this code already exists.", uniqueField: "code" };

async function isAdmin() {
  try {
    await assertRole("admin");
    return true;
  } catch {
    return false;
  }
}

export async function createBranch(input: unknown): Promise<ActionResult> {
  if (!(await isAdmin())) return forbidden;
  const parsed = branchSchema.safeParse(input);
  if (!parsed.success) return zodFailure(parsed.error);

  const { error } = await createAdminClient().from("branches").insert(parsed.data);
  if (error) return dbFailure(error, UNIQUE);
  revalidatePath("/admin/branches");
  return { ok: true, message: `Branch ${parsed.data.code} created.` };
}

export async function updateBranch(id: unknown, input: unknown): Promise<ActionResult> {
  if (!(await isAdmin())) return forbidden;
  const parsedId = idSchema.safeParse(id);
  const parsed = branchSchema.safeParse(input);
  if (!parsedId.success) return { ok: false, error: "Invalid branch." };
  if (!parsed.success) return zodFailure(parsed.error);

  const { data, error } = await createAdminClient()
    .from("branches")
    .update(parsed.data)
    .eq("id", parsedId.data)
    .select("id")
    .maybeSingle();
  if (error) return dbFailure(error, UNIQUE);
  if (!data) return { ok: false, error: "Branch not found." };
  revalidatePath("/admin/branches");
  return { ok: true, message: `Branch ${parsed.data.code} updated.` };
}

/**
 * Activate / deactivate (PDF 4.1 "mark it inactive"). Deactivating a branch that
 * students already chose is allowed: their existing choice stays valid, but no new
 * student can select it.
 */
export async function setBranchStatus(id: unknown, status: unknown): Promise<ActionResult> {
  if (!(await isAdmin())) return forbidden;
  const parsedId = idSchema.safeParse(id);
  const parsedStatus = z.enum(["active", "inactive"]).safeParse(status);
  if (!parsedId.success || !parsedStatus.success) return { ok: false, error: "Invalid request." };

  const { data, error } = await createAdminClient()
    .from("branches")
    .update({ status: parsedStatus.data })
    .eq("id", parsedId.data)
    .select("code")
    .maybeSingle();
  if (error) return dbFailure(error);
  if (!data) return { ok: false, error: "Branch not found." };
  revalidatePath("/admin/branches");
  return { ok: true, message: `Branch ${data.code} is now ${parsedStatus.data}.` };
}

/**
 * Safe delete (PDF 4.1): a branch already chosen by any student is never
 * hard-deleted. We block it with a clear message (admin can mark it inactive);
 * the FK ON DELETE RESTRICT is the database-level backstop.
 */
export async function deleteBranch(id: unknown): Promise<ActionResult> {
  if (!(await isAdmin())) return forbidden;
  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, error: "Invalid branch." };
  const db = createAdminClient();

  const { count } = await db.from("students").select("id", { count: "exact", head: true }).eq("branch_id", parsedId.data);
  if (count) {
    return {
      ok: false,
      error: `Cannot delete: ${count} student(s) selected this branch. Mark it inactive instead.`,
    };
  }

  const { data, error } = await db.from("branches").delete().eq("id", parsedId.data).select("code").maybeSingle();
  if (error)
    return dbFailure(error, { foreignKey: "Cannot delete: students selected this branch. Mark it inactive instead." });
  if (!data) return { ok: false, error: "Branch not found." };
  revalidatePath("/admin/branches");
  return { ok: true, message: `Branch ${data.code} deleted.` };
}
