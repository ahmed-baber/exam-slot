import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { PHOTO_MAX_BYTES, PHOTO_TYPES } from "@/features/students/schema";

const BUCKET = "student-photos";

/**
 * POST /api/admin/students/:id/photo (multipart, field "photo") — admin only.
 * Optional profile photo (PDF 4.3): JPEG/PNG/WebP up to 1 MB, stored in a PRIVATE
 * bucket and only ever shown through short-lived signed URLs.
 */
export async function POST(request: NextRequest, ctx: RouteContext<"/api/admin/students/[id]/photo">) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  if (user.role !== "admin") return NextResponse.json({ ok: false, error: "You are not allowed to do this." }, { status: 403 });

  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return NextResponse.json({ ok: false, error: "Invalid student." }, { status: 400 });

  const form = await request.formData().catch(() => null);
  const file = form?.get("photo");
  if (!file || typeof file === "string" || file.size === 0)
    return NextResponse.json({ ok: false, error: "Choose an image file." }, { status: 400 });
  if (!PHOTO_TYPES.includes(file.type))
    return NextResponse.json({ ok: false, error: "Photo must be JPEG, PNG or WebP." }, { status: 400 });
  if (file.size > PHOTO_MAX_BYTES)
    return NextResponse.json({ ok: false, error: "Photo must be 1 MB or smaller." }, { status: 400 });

  const db = createAdminClient();
  const { data: student } = await db.from("students").select("photo_url").eq("id", id).maybeSingle();
  if (!student) return NextResponse.json({ ok: false, error: "Student not found." }, { status: 404 });

  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const path = `${id}/${Date.now()}.${ext}`;
  const { error } = await db.storage.from(BUCKET).upload(path, file, { contentType: file.type, upsert: false });
  if (error) return NextResponse.json({ ok: false, error: "Photo upload failed. Please try again." }, { status: 500 });

  await db.from("students").update({ photo_url: path }).eq("id", id);
  if (student.photo_url) await db.storage.from(BUCKET).remove([student.photo_url]);
  revalidatePath(`/admin/students/${id}`);
  return NextResponse.json({ ok: true, message: "Photo updated." });
}
