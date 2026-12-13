import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { paginate, searchPattern, type ListParams } from "@/lib/list";
import type { SlotRow } from "./schema";

/** Server-side search (course code / title / date) + pagination (PDF 4.5, 4.7). */
export async function listSlots(params: ListParams) {
  const pattern = searchPattern(params.q);
  const isDate = /^\d{4}-\d{2}-\d{2}$/.test(params.q);
  const build = () => {
    let query = createAdminClient()
      .from("slot_directory")
      .select("id, course_id, course_code, course_title, exam_date, start_time, end_time, selected_count, created_at", { count: "exact" })
      .order("exam_date")
      .order("start_time")
      .order("course_code");
    if (isDate) query = query.eq("exam_date", params.q);
    else if (pattern) query = query.or(`course_code.ilike.${pattern},course_title.ilike.${pattern}`);
    return query;
  };
  return paginate<SlotRow>(build, params);
}

export async function activeCourseOptions() {
  const { data } = await createAdminClient().from("courses").select("id, course_code, title").eq("status", "active").order("course_code");
  return (data ?? []).map((c) => ({ value: c.id, label: `${c.course_code} — ${c.title}` }));
}
