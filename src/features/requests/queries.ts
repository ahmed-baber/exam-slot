import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { paginate, searchPattern, type ListParams } from "@/lib/list";

export type RequestRow = {
  id: string;
  student_id: string;
  full_name: string;
  registration_no: string;
  request_type: "branch_change" | "date_sheet_change";
  reason: string;
  status: "pending" | "approved" | "rejected";
  admin_remark: string | null;
  created_at: string;
  decided_at: string | null;
  consumed_at: string | null;
};

export const STATUSES = ["pending", "approved", "rejected"] as const;
export const TYPES = ["branch_change", "date_sheet_change"] as const;

/** Admin request list (PDF 4.6): status + type filters, search, server-side pagination. */
export async function listRequests(params: ListParams, status?: string, type?: string) {
  const pattern = searchPattern(params.q);
  const build = () => {
    let query = createAdminClient()
      .from("request_directory")
      .select("id, student_id, full_name, registration_no, request_type, reason, status, admin_remark, created_at, decided_at, consumed_at", {
        count: "exact",
      })
      .order("created_at", { ascending: false })
      .order("id");
    if (status && (STATUSES as readonly string[]).includes(status)) query = query.eq("status", status);
    if (type && (TYPES as readonly string[]).includes(type)) query = query.eq("request_type", type);
    if (pattern) query = query.or(`full_name.ilike.${pattern},registration_no.ilike.${pattern},reason.ilike.${pattern}`);
    return query;
  };
  return paginate<RequestRow>(build, params);
}
