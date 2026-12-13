import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createSessionClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export type Role = "admin" | "student";
export type SessionUser = { id: string; email: string; role: Role; fullName: string };

/** Current signed-in user with role from `profiles`, or null. Cached per request. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await createSessionClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await createAdminClient()
    .from("profiles")
    .select("role, full_name, email")
    .eq("id", user.id)
    .single();
  if (!profile) return null;

  return { id: user.id, email: profile.email, role: profile.role, fullName: profile.full_name };
});

/** Use in admin pages/layouts: redirects students and signed-out users. */
export async function requireAdmin(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "admin") redirect("/student");
  return user;
}

/** Use in student pages/layouts: redirects admins and signed-out users. */
export async function requireStudent(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "student") redirect("/admin");
  return user;
}

/**
 * Use inside server actions / route handlers: never redirects, throws instead,
 * so a forged request from a student to an admin action is rejected.
 */
export async function assertRole(role: Role): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user || user.role !== role) throw new Error("FORBIDDEN");
  return user;
}

export function homeFor(role: Role) {
  return role === "admin" ? "/admin" : "/student";
}
