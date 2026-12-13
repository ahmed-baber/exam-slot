import Link from "next/link";
import { redirect } from "next/navigation";
import { ClipboardList } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { parseListParams } from "@/lib/list";
import { listStudents } from "@/features/students/queries";
import { MAX_COURSES, MIN_COURSES } from "@/features/assignments/rules";
import { AssignmentBadge } from "@/features/assignments/badge";
import { EmptyRow, PageHeader, TableCard, td, th } from "@/components/admin/list-parts";
import { SearchBox } from "@/components/admin/search-box";
import { Pagination } from "@/components/admin/pagination";

export const metadata = { title: "Course assignments" };

export default async function AssignmentsPage({ searchParams }: PageProps<"/admin/assignments">) {
  await requireAdmin();
  const params = parseListParams(await searchParams);
  const result = await listStudents(params);
  if (result.total > 0 && params.page > result.totalPages) {
    redirect(`/admin/assignments?q=${encodeURIComponent(params.q)}&page=${result.totalPages}&pageSize=${params.pageSize}`);
  }

  return (
    <div>
      <PageHeader
        title="Course assignments"
        description={`Each student needs ${MIN_COURSES} to ${MAX_COURSES} courses. Students with fewer than ${MIN_COURSES} cannot design a date sheet.`}
      />
      <TableCard
        toolbar={<SearchBox placeholder="Search name, email or reg. no." />}
        footer={<Pagination page={result.page} pageSize={result.pageSize} total={result.total} totalPages={result.totalPages} />}
      >
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="bg-slate-50">
            <tr>
              <th className={th}>Reg. no.</th>
              <th className={th}>Student</th>
              <th className={th}>Program</th>
              <th className={th}>Courses</th>
              <th className={th}>Status</th>
              <th className={th}>Date sheet</th>
              <th className={`${th} text-right`}>Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {result.rows.length === 0 && <EmptyRow colSpan={7} searching={!!params.q} />}
            {result.rows.map((s) => (
              <tr key={s.id} className="hover:bg-slate-50">
                <td className={`${td} font-mono font-semibold`}>{s.registration_no}</td>
                <td className={td}>{s.full_name}</td>
                <td className={td}>{s.program}</td>
                <td className={td}>
                  {s.course_count} / {MAX_COURSES}
                </td>
                <td className={td}>
                  <AssignmentBadge count={s.course_count} />
                </td>
                <td className={td}>{s.date_sheet_saved ? "Saved (locked)" : <span className="text-slate-400">Not saved</span>}</td>
                <td className={`${td} text-right`}>
                  <Link
                    href={`/admin/assignments/${s.id}`}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-50"
                  >
                    <ClipboardList className="h-3.5 w-3.5" aria-hidden /> Manage
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableCard>
    </div>
  );
}
