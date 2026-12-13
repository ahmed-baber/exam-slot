import { redirect } from "next/navigation";
import { format } from "date-fns";
import { requireAdmin } from "@/lib/auth";
import { parseListParams } from "@/lib/list";
import { listRequests } from "@/features/requests/queries";
import { DecideButton, RequestFilters } from "@/features/requests/request-ui";
import { EmptyRow, PageHeader, StatusBadge, TableCard, td, th } from "@/components/admin/list-parts";
import { SearchBox } from "@/components/admin/search-box";
import { Pagination } from "@/components/admin/pagination";

export const metadata = { title: "Student requests" };

const TYPE_LABEL = { branch_change: "Change branch", date_sheet_change: "Change date sheet" } as const;

export default async function RequestsPage({ searchParams }: PageProps<"/admin/requests">) {
  await requireAdmin();
  const raw = await searchParams;
  const params = parseListParams(raw);
  const status = typeof raw.status === "string" ? raw.status : undefined;
  const type = typeof raw.type === "string" ? raw.type : undefined;
  const result = await listRequests(params, status, type);
  if (result.total > 0 && params.page > result.totalPages) {
    const qs = new URLSearchParams({ q: params.q, page: String(result.totalPages), pageSize: String(params.pageSize), ...(status && { status }), ...(type && { type }) });
    redirect(`/admin/requests?${qs.toString()}`);
  }

  return (
    <div>
      <PageHeader title="Student requests" description="Approving a request unlocks the matching action once for the student." />
      <TableCard
        toolbar={
          <>
            <SearchBox placeholder="Search student, reg. no. or reason" />
            <RequestFilters />
          </>
        }
        footer={<Pagination page={result.page} pageSize={result.pageSize} total={result.total} totalPages={result.totalPages} />}
      >
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="bg-slate-50">
            <tr>
              <th className={th}>Student</th>
              <th className={th}>Type</th>
              <th className={th}>Reason</th>
              <th className={th}>Raised</th>
              <th className={th}>Status</th>
              <th className={th}>Admin remark</th>
              <th className={`${th} text-right`}>Decision</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {result.rows.length === 0 && <EmptyRow colSpan={7} searching={!!(params.q || status || type)} />}
            {result.rows.map((r) => (
              <tr key={r.id} className="align-top hover:bg-slate-50">
                <td className={td}>
                  <span className="font-medium text-slate-900">{r.full_name}</span>
                  <span className="block font-mono text-xs text-slate-500">{r.registration_no}</span>
                </td>
                <td className={td}>{TYPE_LABEL[r.request_type]}</td>
                <td className={`${td} min-w-56 max-w-sm whitespace-normal`}>{r.reason}</td>
                <td className={td}>{format(new Date(r.created_at), "dd MMM yyyy, h:mm a")}</td>
                <td className={td}>
                  <StatusBadge status={r.status} />
                  {r.status === "approved" && (
                    <span className="mt-1 block text-xs text-slate-500">{r.consumed_at ? "Unlock used" : "Unlock not used yet"}</span>
                  )}
                </td>
                <td className={`${td} max-w-xs whitespace-normal`}>{r.admin_remark ?? <span className="text-slate-400">—</span>}</td>
                <td className={`${td} text-right`}>
                  {r.status === "pending" ? (
                    <DecideButton id={r.id} name={r.full_name} typeLabel={TYPE_LABEL[r.request_type]} reason={r.reason} />
                  ) : (
                    <span className="text-xs text-slate-500">{r.decided_at ? `Decided ${format(new Date(r.decided_at), "dd MMM")}` : "Decided"}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableCard>
    </div>
  );
}
