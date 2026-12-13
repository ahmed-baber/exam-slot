import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { parseListParams } from "@/lib/list";
import { listBranches } from "@/features/branches/queries";
import { BranchFormButton } from "@/features/branches/branch-form";
import { DeleteBranchButton } from "@/features/branches/delete-branch";
import { ToggleBranchStatusButton, ViewBranchButton } from "@/features/branches/branch-row-actions";
import { EmptyRow, PageHeader, StatusBadge, TableCard, td, th } from "@/components/admin/list-parts";
import { SearchBox } from "@/components/admin/search-box";
import { Pagination } from "@/components/admin/pagination";

export const metadata = { title: "Branches" };

export default async function BranchesPage({ searchParams }: PageProps<"/admin/branches">) {
  await requireAdmin();
  const params = parseListParams(await searchParams);
  const result = await listBranches(params);

  // A page number past the end (e.g. after a search or delete) jumps to the last real page.
  if (result.total > 0 && params.page > result.totalPages) {
    redirect(`/admin/branches?q=${encodeURIComponent(params.q)}&page=${result.totalPages}&pageSize=${params.pageSize}`);
  }

  return (
    <div>
      <PageHeader
        title="Branches"
        description="Campuses where students sit their exams. Students can only choose active branches."
        action={<BranchFormButton />}
      />
      <TableCard
        toolbar={<SearchBox placeholder="Search name, code or city" />}
        footer={<Pagination page={result.page} pageSize={result.pageSize} total={result.total} totalPages={result.totalPages} />}
      >
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="bg-slate-50">
            <tr>
              <th className={th}>Code</th>
              <th className={th}>Name</th>
              <th className={th}>City</th>
              <th className={`${th} hidden 2xl:table-cell`}>Address</th>
              <th className={th}>Contact</th>
              <th className={th}>Students</th>
              <th className={th}>Status</th>
              <th className={`${th} text-right`}>Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {result.rows.length === 0 && <EmptyRow colSpan={8} searching={!!params.q} />}
            {result.rows.map((b) => (
              <tr key={b.id} className="hover:bg-slate-50">
                <td className={`${td} font-mono font-semibold`}>{b.code}</td>
                <td className={td}>{b.name}</td>
                <td className={td}>{b.city}</td>
                <td className={`${td} hidden max-w-xs truncate 2xl:table-cell`} title={b.address}>
                  {b.address}
                </td>
                <td className={td}>{b.contact_number}</td>
                <td className={td}>{b.student_count}</td>
                <td className={td}>
                  <StatusBadge status={b.status} />
                </td>
                <td className={`${td} text-right`}>
                  <div className="flex justify-end gap-1">
                    <ViewBranchButton branch={b} />
                    <BranchFormButton branch={b} />
                    <ToggleBranchStatusButton branch={b} />
                    <DeleteBranchButton id={b.id} code={b.code} studentCount={b.student_count ?? 0} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableCard>
    </div>
  );
}
