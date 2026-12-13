import { format } from "date-fns";
import { requireStudent } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { RequestForm } from "@/features/student/client-bits";
import { StatusBadge } from "@/components/admin/list-parts";

export const metadata = { title: "Need help" };

const TYPE_LABEL = { branch_change: "Change branch", date_sheet_change: "Change date sheet" } as const;

export default async function StudentRequestsPage() {
  const user = await requireStudent();
  // Only this student's own requests (id from the session).
  const { data: requests } = await createAdminClient()
    .from("change_requests")
    .select("id, request_type, reason, status, admin_remark, created_at, decided_at, consumed_at")
    .eq("student_id", user.id)
    .order("created_at", { ascending: false });

  return (
    <div className="page-enter mx-auto grid max-w-5xl gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <section className="h-fit rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h1 className="text-lg font-semibold text-slate-900">Need help?</h1>
        <p className="mb-4 text-sm text-slate-600">
          Ask the administration to unlock your branch or date sheet. If approved, you can make the change once.
        </p>
        <RequestForm />
      </section>
      <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <h2 className="border-b border-slate-200 px-5 py-3 text-sm font-semibold">My requests</h2>
        {(requests ?? []).length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-slate-500">You have not raised any requests yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {(requests ?? []).map((r) => (
              <li key={r.id} className="flex flex-col gap-1.5 px-5 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium text-slate-900">{TYPE_LABEL[r.request_type as keyof typeof TYPE_LABEL]}</span>
                  <StatusBadge status={r.status} />
                </div>
                <p className="text-sm text-slate-700">{r.reason}</p>
                <p className="text-xs text-slate-500">
                  Raised {format(new Date(r.created_at), "dd MMM yyyy, h:mm a")}
                  {r.decided_at && ` · Decided ${format(new Date(r.decided_at), "dd MMM yyyy, h:mm a")}`}
                  {r.status === "approved" && (r.consumed_at ? " · Unlock used" : " · Unlock available")}
                </p>
                {r.admin_remark && (
                  <p className="rounded-md bg-slate-50 px-3 py-2 text-sm text-slate-700">
                    <span className="font-medium">Admin remark:</span> {r.admin_remark}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
