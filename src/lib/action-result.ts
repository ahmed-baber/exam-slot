import type { z } from "zod";

/** Uniform return value of every admin server action (rendered as toast / field errors). */
export type ActionResult =
  | { ok: true; message: string; id?: string; warning?: string; link?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

export function zodFailure(error: z.ZodError): ActionResult {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
  return { ok: false, error: "Please fix the highlighted fields.", fieldErrors };
}

type PgError = { code?: string; message?: string; details?: string } | null;

/** Maps Postgres errors to friendly messages; never leaks raw SQL errors to the UI. */
export function dbFailure(
  error: PgError,
  messages: { unique?: string; foreignKey?: string; check?: string; uniqueField?: string } = {},
): ActionResult {
  if (error?.code === "23505")
    return {
      ok: false,
      error: messages.unique ?? "This record already exists.",
      fieldErrors: messages.uniqueField ? { [messages.uniqueField]: messages.unique ?? "Already exists" } : undefined,
    };
  if (error?.code === "23503") return { ok: false, error: messages.foreignKey ?? "This record is in use and cannot be removed." };
  if (error?.code === "23514") return { ok: false, error: messages.check ?? "A value is outside the allowed range." };
  console.error("[db]", error);
  return { ok: false, error: "Something went wrong. Please try again." };
}

export const forbidden: ActionResult = { ok: false, error: "You are not allowed to do this." };
