"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createSessionClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { homeFor, type Role } from "@/lib/auth";
import { consumeToken, issuePasswordLink } from "@/lib/tokens";
import { sendPasswordResetEmail } from "@/lib/email";

export type FormState =
  | { error?: string; success?: string; fieldErrors?: Record<string, string>; email?: string }
  | undefined;

const emailSchema = z.email("Enter a valid email address").trim().toLowerCase().max(254);

function fieldErrors(error: z.ZodError) {
  const out: Record<string, string> = {};
  for (const issue of error.issues) out[String(issue.path[0])] ??= issue.message;
  return out;
}

// ---------------------------------------------------------------------------
// Login (PDF 5.1) — email + password; no self-registration exists anywhere
// ---------------------------------------------------------------------------
const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required").max(128),
});

export async function loginAction(_prev: FormState, formData: FormData): Promise<FormState> {
  // Echo the email back so React's post-action form reset keeps it filled in.
  const email = String(formData.get("email") ?? "").slice(0, 254);
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), email };

  const supabase = await createSessionClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error || !data.user) return { error: "Invalid email or password.", email };

  const { data: profile } = await createAdminClient()
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .single();
  if (!profile) {
    await supabase.auth.signOut();
    return { error: "This account has no portal profile. Contact the administrator." };
  }
  redirect(homeFor(profile.role as Role));
}

export async function logoutAction() {
  const supabase = await createSessionClient();
  await supabase.auth.signOut();
  redirect("/login");
}

// ---------------------------------------------------------------------------
// Forgot password (PDF 5.1) — same single-use, 24h email link as account setup.
// Always returns the same message so it cannot be used to discover emails.
// ---------------------------------------------------------------------------
export async function forgotPasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = emailSchema.safeParse(formData.get("email"));
  if (!parsed.success) return { fieldErrors: { email: parsed.error.issues[0].message } };

  const { data: profile } = await createAdminClient()
    .from("profiles")
    .select("id, full_name, email")
    .eq("email", parsed.data)
    .maybeSingle();

  if (profile) {
    const link = await issuePasswordLink(profile.id, "reset");
    await sendPasswordResetEmail(profile.email, profile.full_name, link);
  }
  return { success: "If an account exists for that email, a reset link has been sent. It expires in 24 hours." };
}

// ---------------------------------------------------------------------------
// Set password from a setup/reset link (PDF 4.3) — token single-use + expiring;
// Supabase Auth stores only a bcrypt hash of the password.
// ---------------------------------------------------------------------------
const passwordSchema = z
  .object({
    token: z.string().min(1).max(200),
    password: z
      .string()
      .min(8, "At least 8 characters")
      .max(72, "At most 72 characters")
      .regex(/[A-Za-z]/, "Must contain a letter")
      .regex(/[0-9]/, "Must contain a number"),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords do not match" });

export async function setPasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = passwordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const result = await consumeToken(parsed.data.token);
  if (!result.ok) {
    const msg = {
      invalid: "This link is invalid.",
      expired: "This link has expired. Use “Forgot password” to get a new one.",
      used: "This link has already been used. Use “Forgot password” to get a new one.",
    }[result.reason];
    return { error: msg };
  }

  const { error } = await createAdminClient().auth.admin.updateUserById(result.userId, {
    password: parsed.data.password,
  });
  if (error) return { error: "Could not set the password. Request a new link and try again." };

  redirect("/login?password=set");
}
