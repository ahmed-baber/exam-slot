import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { paginate, searchPattern, type ListParams } from "@/lib/list";
import type { Branch } from "./schema";

/** Server-side search + pagination (PDF 4.7): only the requested page is read; count is the filtered total. */
export async function listBranches(params: ListParams) {
  const pattern = searchPattern(params.q);
  const build = () => {
    let query = createAdminClient()
      .from("branches")
      .select("id, name, code, city, address, contact_number, status, created_at, students(count)", { count: "exact" })
      .order("name")
      .order("id");
    if (pattern) query = query.or(`name.ilike.${pattern},code.ilike.${pattern},city.ilike.${pattern}`);
    return query;
  };

  const result = await paginate(build, params);
  const rows: Branch[] = result.rows.map(({ students, ...b }) => ({
    ...(b as Omit<Branch, "student_count">),
    student_count: (students as unknown as { count: number }[])[0]?.count ?? 0,
  }));
  return { ...result, rows };
}
