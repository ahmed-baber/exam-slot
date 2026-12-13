import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { paginate, searchPattern, type ListParams } from "@/lib/list";
import type { StudentRow } from "./schema";

/** Server-side search (name, email, registration no., program) + pagination (PDF 4.7). */
export async function listStudents(params: ListParams) {
  const pattern = searchPattern(params.q);
  const build = () => {
    let query = createAdminClient()
      .from("student_directory")
      .select(
        "id, full_name, email, registration_no, program, semester, session, branch_code, branch_name, course_count, date_sheet_saved, created_at",
        { count: "exact" },
      )
      .order("registration_no")
      .order("id");
    if (pattern)
      query = query.or(
        `full_name.ilike.${pattern},email.ilike.${pattern},registration_no.ilike.${pattern},program.ilike.${pattern}`,
      );
    return query;
  };
  return paginate<StudentRow>(build, params);
}

type StudentRecord = {
  id: string;
  phone: string;
  cnic: string;
  date_of_birth: string;
  gender: "male" | "female" | "other";
  address: string;
  photo_url: string | null;
  guardian_name: string;
  guardian_cnic: string;
  guardian_occupation: string;
  guardian_contact: string;
  emergency_contact: string;
  registration_no: string;
  program: string;
  semester: number;
  session: string;
  previous_qualification: string;
  previous_institute: string;
  previous_marks: string;
  branch_id: string | null;
  branch_selected_at: string | null;
  branch_change_unlocked: boolean;
  created_at: string;
};

/** Full record for the admin view / edit pages, or null if it does not exist. */
export async function getStudent(id: string) {
  const db = createAdminClient();
  const { data: raw, error } = await db
    .from("students")
    .select(
      "*, profiles!inner(full_name, email), branches(code, name, city), course_assignments(courses(course_code, title, credit_hours))",
    )
    .eq("id", id)
    .maybeSingle();
  if (error || !raw) return null;
  const { profiles, branches, course_assignments, ...rest } = raw;
  const data: StudentRecord = rest as StudentRecord;

  let photoUrl: string | null = null;
  if (data.photo_url) {
    const { data: signed } = await db.storage.from("student-photos").createSignedUrl(data.photo_url, 60 * 60);
    photoUrl = signed?.signedUrl ?? null;
  }

  const [{ data: setupToken }, { data: authUser }] = await Promise.all([
    db
      .from("auth_tokens")
      .select("used_at")
      .eq("user_id", id)
      .not("used_at", "is", null)
      .limit(1)
      .maybeSingle(),
    db.auth.admin.getUserById(id),
  ]);
  const accountActive = !!setupToken || !!authUser.user?.last_sign_in_at;

  const profile = profiles as unknown as { full_name: string; email: string };
  type AssignedCourse = { course_code: string; title: string; credit_hours: number };
  const courses: AssignedCourse[] = ((course_assignments ?? []) as unknown as { courses: AssignedCourse }[])
    .map((a) => a.courses)
    .sort((a, b) => a.course_code.localeCompare(b.course_code));
  return {
    ...data,
    full_name: profile.full_name,
    email: profile.email,
    branch: branches as unknown as { code: string; name: string; city: string } | null,
    courses,
    photoSignedUrl: photoUrl,
    accountActive,
  };
}

export type StudentDetails = NonNullable<Awaited<ReturnType<typeof getStudent>>>;
