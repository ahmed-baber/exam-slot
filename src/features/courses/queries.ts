import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { paginate, searchPattern, type ListParams } from "@/lib/list";
import type { Course } from "./schema";

/** Server-side search + pagination (PDF 4.7) over course code, title and department. */
export async function listCourses(params: ListParams) {
  const pattern = searchPattern(params.q);
  const build = () => {
    let query = createAdminClient()
      .from("courses")
      .select(
        "id, course_code, title, credit_hours, department, status, created_at, course_assignments(count), exam_slots(count)",
        { count: "exact" },
      )
      .order("course_code")
      .order("id");
    if (pattern) query = query.or(`course_code.ilike.${pattern},title.ilike.${pattern},department.ilike.${pattern}`);
    return query;
  };

  const result = await paginate(build, params);
  const countOf = (v: unknown) => (v as { count: number }[])[0]?.count ?? 0;
  const rows: Course[] = result.rows.map(({ course_assignments, exam_slots, ...c }) => ({
    ...(c as Omit<Course, "assignment_count" | "slot_count">),
    assignment_count: countOf(course_assignments),
    slot_count: countOf(exam_slots),
  }));
  return { ...result, rows };
}
