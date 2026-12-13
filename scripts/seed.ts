/**
 * Repeatable demo seed (PDF §10: ≥1 admin, 3 branches, 8 courses, 5 students, a few slots).
 * Usage: npm run seed   (reads .env.local; wipes ExamSlot data, all student logins and *@examslot.test users first)
 */
import { config } from "dotenv";
import { createHash, randomBytes } from "node:crypto";
import { addDays, format } from "date-fns";
import { createClient } from "@supabase/supabase-js";

config({ path: ".env.local" });

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const demoPassword = process.env.SEED_DEMO_PASSWORD;
const appUrl = process.env.APP_URL ?? "http://localhost:3000";
if (!url || !serviceKey) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local");
if (!demoPassword || demoPassword.length < 8) throw new Error("Set SEED_DEMO_PASSWORD (min 8 chars) in .env.local");

const db = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
const DOMAIN = "@examslot.test";
const NIL = "00000000-0000-0000-0000-000000000000";

function must<T>(res: { data: T | null; error: { message: string } | null }, what: string): T {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return res.data as T;
}

async function wipe() {
  // Order respects foreign keys; auth users cascade to profiles/students/tokens.
  for (const t of ["change_requests", "date_sheet_selections", "date_sheets", "exam_slots", "course_assignments"]) {
    must(await db.from(t).delete().neq("id", NIL), `wipe ${t}`);
  }
  const { data: studentProfiles } = await db.from("profiles").select("id").eq("role", "student");
  const studentIds = new Set((studentProfiles ?? []).map((p) => p.id));
  for (let page = 1; ; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    // Demo accounts plus every student login (including students created through the UI with real emails).
    const demo = data.users.filter((u) => u.email?.endsWith(DOMAIN) || studentIds.has(u.id));
    for (const u of demo) {
      const { error: delError } = await db.auth.admin.deleteUser(u.id);
      if (delError) throw new Error(`delete user ${u.email}: ${delError.message}`);
    }
    if (data.users.length < 200) break;
  }
  for (const t of ["students", "courses", "branches"]) must(await db.from(t).delete().neq("id", NIL), `wipe ${t}`);
}

async function createUser(email: string, fullName: string, role: "admin" | "student", withPassword: boolean) {
  const { data, error } = await db.auth.admin.createUser({
    email,
    email_confirm: true,
    ...(withPassword ? { password: demoPassword } : {}),
  });
  if (error || !data.user) throw new Error(`create ${email}: ${error?.message}`);
  must(await db.from("profiles").insert({ id: data.user.id, role, full_name: fullName, email }), `profile ${email}`);
  return data.user.id;
}

async function ensurePhotoBucket() {
  // Private bucket for optional student photos (PDF 4.3); served only via short-lived signed URLs.
  const { data } = await db.storage.getBucket("student-photos");
  if (!data) {
    const { error } = await db.storage.createBucket("student-photos", {
      public: false,
      fileSizeLimit: 1024 * 1024,
      allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
    });
    if (error && !/already exists/i.test(error.message)) throw new Error(`create bucket: ${error.message}`);
  }
}

async function main() {
  await ensurePhotoBucket();
  console.log("Wiping previous demo data…");
  await wipe();

  console.log("Creating admin…");
  await createUser(`admin${DOMAIN}`, "Registrar Admin", "admin", true);

  console.log("Creating branches…");
  const branches = must(
    await db
      .from("branches")
      .insert([
        { name: "Lahore Campus", code: "LHR", city: "Lahore", address: "1 Mall Road, Lahore", contact_number: "042-111-000-001", status: "active" },
        { name: "Karachi Campus", code: "KHI", city: "Karachi", address: "2 Shahrah-e-Faisal, Karachi", contact_number: "021-111-000-002", status: "active" },
        { name: "Islamabad Campus", code: "ISB", city: "Islamabad", address: "3 Jinnah Avenue, Islamabad", contact_number: "051-111-000-003", status: "active" },
        { name: "Quetta Campus", code: "QTA", city: "Quetta", address: "4 Zarghoon Road, Quetta", contact_number: "081-111-000-004", status: "inactive" },
      ])
      .select("id, code"),
    "branches",
  );

  console.log("Creating courses…");
  const courseRows = [
    ["CS101", "Introduction to Computing", 3, "Computer Science"],
    ["CS201", "Data Structures", 3, "Computer Science"],
    ["CS301", "Database Systems", 3, "Computer Science"],
    ["MTH101", "Calculus I", 3, "Mathematics"],
    ["MTH202", "Linear Algebra", 3, "Mathematics"],
    ["ENG101", "English Composition", 2, "English"],
    ["PHY101", "Physics I", 4, "Physics"],
    ["MGT201", "Principles of Management", 3, "Management"],
  ] as const;
  const courses = must(
    await db
      .from("courses")
      .insert(courseRows.map(([course_code, title, credit_hours, department]) => ({ course_code, title, credit_hours, department })))
      .select("id, course_code"),
    "courses",
  );
  const C = Object.fromEntries(courses.map((c) => [c.course_code, c.id])) as Record<string, string>;

  console.log("Creating students…");
  const people = [
    { key: "ali", name: "Ali Raza", gender: "male", reg: "VU-2024-0001", program: "BS Computer Science", pwd: true },
    { key: "sara", name: "Sara Ahmed", gender: "female", reg: "VU-2024-0002", program: "BS Computer Science", pwd: true },
    { key: "usman", name: "Usman Tariq", gender: "male", reg: "VU-2024-0003", program: "BS Mathematics", pwd: true },
    { key: "ayesha", name: "Ayesha Khan", gender: "female", reg: "VU-2024-0004", program: "BBA", pwd: true },
    { key: "bilal", name: "Bilal Hussain", gender: "male", reg: "VU-2024-0005", program: "BS Computer Science", pwd: false },
  ] as const;
  const S: Record<string, string> = {};
  for (const [i, p] of people.entries()) {
    const id = await createUser(`${p.key}${DOMAIN}`, p.name, "student", p.pwd);
    S[p.key] = id;
    must(
      await db.from("students").insert({
        id,
        phone: `0300-000000${i}`,
        cnic: `35202-000000${i}-1`,
        date_of_birth: `200${i}-0${i + 1}-15`,
        gender: p.gender,
        address: `House ${i + 10}, Street ${i + 1}, Demo Town`,
        guardian_name: `Guardian of ${p.name}`,
        guardian_cnic: `35202-100000${i}-3`,
        guardian_occupation: "Engineer",
        guardian_contact: `0321-000000${i}`,
        emergency_contact: `0333-000000${i}`,
        registration_no: p.reg,
        program: p.program,
        semester: 3,
        session: "2024-2028",
        previous_qualification: "FSc Pre-Engineering",
        previous_institute: "Demo College",
        previous_marks: `${880 + i * 10}/1100`,
      }),
      `student ${p.key}`,
    );
  }

  // Usman has already chosen ISB, so the branch safe-delete rule (PDF 4.1) can be demoed.
  const isb = branches.find((b) => b.code === "ISB")!;
  must(
    await db.from("students").update({ branch_id: isb.id, branch_selected_at: new Date().toISOString() }).eq("id", S.usman),
    "usman branch",
  );

  console.log("Assigning courses…");
  const plan: Record<string, string[]> = {
    ali: ["CS101", "CS201", "MTH101", "ENG101"], // main demo: 4 courses, has a conflict option
    sara: ["CS101", "CS301", "MTH202", "ENG101", "PHY101"],
    usman: ["MTH101", "MTH202", "PHY101", "CS101", "ENG101", "MGT201"], // 6 = max
    ayesha: ["MGT201", "ENG101"], // 2 → "assignment incomplete"
    bilal: ["CS101", "CS201", "CS301", "ENG101"], // password not set: setup-link demo
  };
  must(
    await db.from("course_assignments").insert(
      Object.entries(plan).flatMap(([s, codes]) => codes.map((code) => ({ student_id: S[s], course_id: C[code] }))),
    ),
    "assignments",
  );

  console.log("Creating exam slots…");
  const d = (n: number) => format(addDays(new Date(), n), "yyyy-MM-dd");
  const slots: [string, number, string, string][] = [
    ["CS101", 7, "09:00", "12:00"],
    ["CS101", 9, "14:00", "17:00"],
    ["CS201", 8, "09:00", "12:00"],
    ["CS201", 10, "09:00", "12:00"],
    ["CS301", 8, "14:00", "17:00"],
    ["CS301", 11, "09:00", "12:00"],
    ["MTH101", 7, "10:00", "13:00"], // overlaps CS101 day+7 09:00–12:00 → intentional conflict
    ["MTH101", 8, "14:00", "17:00"],
    ["MTH202", 9, "09:00", "12:00"],
    ["MTH202", 12, "14:00", "17:00"],
    ["ENG101", 7, "14:00", "16:00"],
    ["ENG101", 10, "14:00", "16:00"],
    ["PHY101", 11, "14:00", "17:00"],
    ["PHY101", 13, "09:00", "12:00"],
    ["MGT201", 12, "09:00", "12:00"],
    ["MGT201", 14, "09:00", "12:00"],
  ];
  must(
    await db
      .from("exam_slots")
      .insert(slots.map(([code, day, start_time, end_time]) => ({ course_id: C[code], exam_date: d(day), start_time, end_time }))),
    "slots",
  );

  // Setup link for Bilal (account with no password yet) — same format the app issues.
  const raw = randomBytes(32).toString("base64url");
  must(
    await db.from("auth_tokens").insert({
      user_id: S.bilal,
      token_hash: createHash("sha256").update(raw).digest("hex"),
      purpose: "setup",
      expires_at: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
    }),
    "token",
  );

  console.log("\nSeed complete.");
  console.log(`  Branches: ${branches.length} (QTA inactive; ISB chosen by Usman) · Courses: ${courses.length} · Students: ${people.length} · Slots: ${slots.length}`);
  console.log(`  Admin:    admin${DOMAIN}`);
  console.log(`  Students: ali, sara, usman, ayesha (incomplete) ${DOMAIN} — password = SEED_DEMO_PASSWORD`);
  console.log(`  Bilal (no password yet) setup link, valid 24h, single use:\n  ${appUrl}/setup-password?token=${raw}`);
}

main().catch((err) => {
  console.error("Seed failed:", err.message ?? err);
  process.exit(1);
});
