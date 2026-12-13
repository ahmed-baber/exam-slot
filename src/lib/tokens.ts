import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { env } from "@/lib/env";

export type TokenPurpose = "setup" | "reset";
const TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // PDF 4.3: time-limited, e.g. 24 hours

const hash = (raw: string) => createHash("sha256").update(raw).digest("hex");

/**
 * Creates a single-use, 24h password link. Only the SHA-256 hash is stored, so
 * a database leak does not expose usable links. Older unused tokens of the
 * same user are invalidated so only the newest link works.
 */
export async function issuePasswordLink(userId: string, purpose: TokenPurpose) {
  const db = createAdminClient();
  const raw = randomBytes(32).toString("base64url");

  await db
    .from("auth_tokens")
    .update({ used_at: new Date().toISOString() })
    .eq("user_id", userId)
    .is("used_at", null);

  const { error } = await db.from("auth_tokens").insert({
    user_id: userId,
    token_hash: hash(raw),
    purpose,
    expires_at: new Date(Date.now() + TOKEN_TTL_MS).toISOString(),
  });
  if (error) throw new Error(`Could not create password link: ${error.message}`);

  const path = purpose === "setup" ? "/setup-password" : "/reset-password";
  return `${env().APP_URL}${path}?token=${encodeURIComponent(raw)}`;
}

export type TokenCheck =
  | { ok: true; tokenId: string; userId: string }
  | { ok: false; reason: "invalid" | "expired" | "used" };

/** Validates a raw token without consuming it (used to render the form). */
export async function checkToken(raw: string): Promise<TokenCheck> {
  if (!raw || raw.length > 200) return { ok: false, reason: "invalid" };
  const { data } = await createAdminClient()
    .from("auth_tokens")
    .select("id, user_id, expires_at, used_at")
    .eq("token_hash", hash(raw))
    .maybeSingle();
  if (!data) return { ok: false, reason: "invalid" };
  if (data.used_at) return { ok: false, reason: "used" };
  if (new Date(data.expires_at).getTime() < Date.now()) return { ok: false, reason: "expired" };
  return { ok: true, tokenId: data.id, userId: data.user_id };
}

/**
 * Atomically marks the token used (conditional update on used_at IS NULL),
 * so two parallel submissions cannot both succeed. Returns the user id.
 */
export async function consumeToken(raw: string): Promise<TokenCheck> {
  const check = await checkToken(raw);
  if (!check.ok) return check;
  const { data } = await createAdminClient()
    .from("auth_tokens")
    .update({ used_at: new Date().toISOString() })
    .eq("id", check.tokenId)
    .is("used_at", null)
    .select("id")
    .maybeSingle();
  if (!data) return { ok: false, reason: "used" };
  return check;
}
