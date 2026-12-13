"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertRole } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { dbFailure, forbidden, zodFailure, type ActionResult } from "@/lib/action-result";
import { issuePasswordLink } from "@/lib/tokens";
import { sendAccountCreatedEmail } from "@/lib/email";
import { studentSchema, type StudentValues } from "./schema";

const idSchema = z.uuid();
const BUCKET = "student-photos";

async function isAdmin() {
  try {
    await assertRole("admin");
    return true;
  } catch {
    return false;
  }
}

/** Unique email + registration number checked against the live database (PDF §7). */
async function uniquenessErrors(values: StudentValues, excludeId?: string): Promise<Record<string, string>> {
  const db = createAdminClient();
  let emailQ = db.from("profiles").select("id").eq("email", values.email);
  let regQ = db.from("students").select("id").eq("registration_no", values.registration_no);
  if (excludeId) {
    emailQ = emailQ.neq("id", excludeId);
    regQ = regQ.neq("id", excludeId);
  }
  const [{ data: e }, { data: r }] = await Promise.all([emailQ.limit(1), regQ.limit(1)]);
  const errors: Record<string, string> = {};
  if (e?.length) errors.email = "This email is already used by another account.";
  if (r?.length) errors.registration_no = "This registration number is already used.";
  return errors;
}

/** Maps a unique-constraint race (two admins saving at once) to the right field. */
function uniqueViolation(error: { code?: string; message?: string } | null): ActionResult | null {
  if (error?.code !== "23505") return null;
  const field = error.message?.includes("registration_no") ? "registration_no" : "email";
  const message = field === "email" ? "This email is already used by another account." : "This registration number is already used.";
  return { ok: false, error: message, fieldErrors: { [field]: message } };
}

function split(values: StudentValues) {
  const { full_name, email, ...student } = values;
  return { profile: { full_name, email }, student };
}

/**
 * Create student (PDF 4.3): auth account WITHOUT a password -> profile -> student
 * record -> single-use 24h setup link emailed. Any failure after the auth user
 * exists deletes that user (cascades), so no half-created student remains.
 */
export async function createStudent(input: unknown): Promise<ActionResult> {
  if (!(await isAdmin())) return forbidden;
  const parsed = studentSchema.safeParse(input);
  if (!parsed.success) return zodFailure(parsed.error);

  const dupes = await uniquenessErrors(parsed.data);
  if (Object.keys(dupes).length) return { ok: false, error: Object.values(dupes)[0], fieldErrors: dupes };

  const db = createAdminClient();
  const { profile, student } = split(parsed.data);
  const { data: created, error: authError } = await db.auth.admin.createUser({ email: profile.email, email_confirm: true });
  if (authError || !created.user) {
    const taken = /already|registered|exists/i.test(authError?.message ?? "");
    return taken
      ? { ok: false, error: "This email is already registered.", fieldErrors: { email: "This email is already registered." } }
      : { ok: false, error: "Could not create the login account. Please try again." };
  }
  const userId = created.user.id;

  const { error: profileError } = await db.from("profiles").insert({ id: userId, role: "student", ...profile });
  const { error: studentError } = profileError
    ? { error: null }
    : await db.from("students").insert({ id: userId, ...student });
  if (profileError || studentError) {
    await db.auth.admin.deleteUser(userId); // compensating rollback
    return uniqueViolation(profileError ?? studentError) ?? dbFailure(profileError ?? studentError);
  }

  revalidatePath("/admin/students");
  const mail = await sendSetupEmail(userId, profile.email, profile.full_name);
  return { ok: true, id: userId, message: `Student ${profile.full_name} created. ${mail.note}`, warning: mail.warning, link: mail.link };
}

type MailOutcome = { note: string; warning?: string; link?: string };

async function sendSetupEmail(userId: string, email: string, name: string): Promise<MailOutcome> {
  try {
    const link = await issuePasswordLink(userId, "setup");
    const result = await sendAccountCreatedEmail(email, name, link);
    if (result.delivered) return { note: `Password setup email sent to ${email}.` };
    // Development fallback / delivery failure: the link is shown to the admin only (documented in README).
    return { note: "Setup email could not be delivered.", warning: `${result.reason}. Share this single-use link with the student:`, link };
  } catch (err) {
    console.error("[setup-email]", err);
    return { note: "Setup link could not be generated.", warning: "Use “Resend setup email” on the student page." };
  }
}

export async function updateStudent(id: unknown, input: unknown): Promise<ActionResult> {
  if (!(await isAdmin())) return forbidden;
  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, error: "Invalid student." };
  const parsed = studentSchema.safeParse(input);
  if (!parsed.success) return zodFailure(parsed.error);

  const db = createAdminClient();
  const { data: current } = await db.from("profiles").select("email, role").eq("id", parsedId.data).maybeSingle();
  if (!current || current.role !== "student") return { ok: false, error: "Student not found." };

  const dupes = await uniquenessErrors(parsed.data, parsedId.data);
  if (Object.keys(dupes).length) return { ok: false, error: Object.values(dupes)[0], fieldErrors: dupes };

  const { profile, student } = split(parsed.data);
  const emailChanged = profile.email !== current.email;
  if (emailChanged) {
    const { error } = await db.auth.admin.updateUserById(parsedId.data, { email: profile.email, email_confirm: true });
    if (error) return { ok: false, error: "This email is already registered.", fieldErrors: { email: "This email is already registered." } };
  }

  const { error: pErr } = await db.from("profiles").update(profile).eq("id", parsedId.data);
  const { error: sErr } = pErr ? { error: null } : await db.from("students").update(student).eq("id", parsedId.data);
  if (pErr || sErr) {
    if (emailChanged) await db.auth.admin.updateUserById(parsedId.data, { email: current.email, email_confirm: true });
    return uniqueViolation(pErr ?? sErr) ?? dbFailure(pErr ?? sErr);
  }
  revalidatePath("/admin/students");
  revalidatePath(`/admin/students/${parsedId.data}`);
  return { ok: true, id: parsedId.data, message: `Student ${profile.full_name} updated.` };
}

/** Deletes the login account; profile, student record, assignments, date sheet and requests cascade. */
export async function deleteStudent(id: unknown): Promise<ActionResult> {
  if (!(await isAdmin())) return forbidden;
  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, error: "Invalid student." };
  const db = createAdminClient();

  const { data: profile } = await db.from("profiles").select("full_name, role").eq("id", parsedId.data).maybeSingle();
  if (!profile || profile.role !== "student") return { ok: false, error: "Student not found." };

  const { data: s } = await db.from("students").select("photo_url").eq("id", parsedId.data).maybeSingle();
  const { error } = await db.auth.admin.deleteUser(parsedId.data);
  if (error) return { ok: false, error: "Could not delete the student. Please try again." };
  if (s?.photo_url) await db.storage.from(BUCKET).remove([s.photo_url]);

  revalidatePath("/admin/students");
  return { ok: true, message: `Student ${profile.full_name} deleted.` };
}

/** Issues a fresh setup link (older unused links are invalidated) and emails it. */
export async function resendSetupEmail(id: unknown): Promise<ActionResult> {
  if (!(await isAdmin())) return forbidden;
  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, error: "Invalid student." };
  const { data: profile } = await createAdminClient()
    .from("profiles")
    .select("full_name, email, role")
    .eq("id", parsedId.data)
    .maybeSingle();
  if (!profile || profile.role !== "student") return { ok: false, error: "Student not found." };

  const mail = await sendSetupEmail(parsedId.data, profile.email, profile.full_name);
  if (mail.warning && !mail.link) return { ok: false, error: `${mail.note} ${mail.warning}` };
  return { ok: true, message: mail.note, warning: mail.warning, link: mail.link };
}

export async function removeStudentPhoto(id: unknown): Promise<ActionResult> {
  if (!(await isAdmin())) return forbidden;
  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, error: "Invalid student." };
  const db = createAdminClient();
  const { data: s } = await db.from("students").select("photo_url").eq("id", parsedId.data).maybeSingle();
  if (!s) return { ok: false, error: "Student not found." };
  if (s.photo_url) {
    await db.from("students").update({ photo_url: null }).eq("id", parsedId.data);
    await db.storage.from(BUCKET).remove([s.photo_url]);
  }
  revalidatePath(`/admin/students/${parsedId.data}`);
  return { ok: true, message: "Photo removed." };
}
