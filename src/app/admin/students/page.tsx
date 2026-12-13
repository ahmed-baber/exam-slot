import Link from "next/link";
import { redirect } from "next/navigation";
import { Eye, Pencil, Plus } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { parseListParams } from "@/lib/list";
import { listStudents } from "@/features/students/queries";
import { DeleteStudentButton, ResendSetupButton } from "@/features/students/student-actions";
import { EmptyRow, PageHeader, TableCard, td, th } from "@/components/admin/list-parts";
import { SearchBox } from "@/components/admin/search-box";
import { Pagination } from "@/components/admin/pagination";

export const metadata = { title: "Students" };

export default async function StudentsPage({ searchParams }: PageProps<"/admin/students">) {
  await requireAdmin();
  const params = parseListParams(await searchParams);
  const result = await listStudents(params);

  if (result.total > 0 && params.page > result.totalPages) {
    redirect(`/admin/students?q=${encodeURIComponent(params.q)}&page=${result.totalPages}&pageSize=${params.pageSize}`);
  }

  return (
    <div>
      <PageHeader
        title="Students"
        description="Students cannot self-register. Creating a student emails them a single-use, 24-hour password setup link."
        action={
          <Link
            href="/admin/students/new"
            className="inline-flex items-center justify-center gap-2 rounded-md bg-brand-800 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
          >
            <Plus className="h-4 w-4" aria-hidden /> Add student
          </Link>
        }
      />
      <TableCard
        toolbar={<SearchBox placeholder="Search name, email, reg. no. or program" />}
        footer={<Pagination page={result.page} pageSize={result.pageSize} total={result.total} totalPages={result.totalPages} />}
      >
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="bg-slate-50">
            <tr>
              <th className={th}>Reg. no.</th>
              <th className={th}>Name</th>
              <th className={th}>Email</th>
              <th className={th}>Program</th>
              <th className={th}>Sem.</th>
              <th className={th}>Branch</th>
              <th className={th}>Courses</th>
              <th className={`${th} text-right`}>Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {result.rows.length === 0 && <EmptyRow colSpan={8} searching={!!params.q} />}
            {result.rows.map((s) => (
              <tr key={s.id} className="hover:bg-slate-50">
                <td className={`${td} font-mono font-semibold`}>{s.registration_no}</td>
                <td className={td}>{s.full_name}</td>
                <td className={td}>{s.email}</td>
                <td className={td}>{s.program}</td>
                <td className={td}>{s.semester}</td>
                <td className={td}>{s.branch_code ?? <span className="text-slate-400">Not selected</span>}</td>
                <td className={td}>{s.course_count}</td>
                <td className={`${td} text-right`}>
                  <div className="flex justify-end gap-1">
                    <Link href={`/admin/students/${s.id}`} className="rounded p-1.5 text-slate-600 hover:bg-slate-100" aria-label={`View ${s.full_name}`} title="View">
                      <Eye className="h-4 w-4" />
                    </Link>
                    <Link href={`/admin/students/${s.id}/edit`} className="rounded p-1.5 text-slate-600 hover:bg-slate-100" aria-label={`Edit ${s.full_name}`} title="Edit">
                      <Pencil className="h-4 w-4" />
                    </Link>
                    <ResendSetupButton id={s.id} compact />
                    <DeleteStudentButton id={s.id} name={s.full_name} />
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
