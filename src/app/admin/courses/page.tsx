import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { parseListParams } from "@/lib/list";
import { listCourses } from "@/features/courses/queries";
import { CourseFormButton } from "@/features/courses/course-form";
import { DeleteCourseButton, ToggleCourseStatusButton, ViewCourseButton } from "@/features/courses/course-row-actions";
import { EmptyRow, PageHeader, StatusBadge, TableCard, td, th } from "@/components/admin/list-parts";
import { SearchBox } from "@/components/admin/search-box";
import { Pagination } from "@/components/admin/pagination";

export const metadata = { title: "Courses" };

export default async function CoursesPage({ searchParams }: PageProps<"/admin/courses">) {
  await requireAdmin();
  const params = parseListParams(await searchParams);
  const result = await listCourses(params);

  if (result.total > 0 && params.page > result.totalPages) {
    redirect(`/admin/courses?q=${encodeURIComponent(params.q)}&page=${result.totalPages}&pageSize=${params.pageSize}`);
  }

  return (
    <div>
      <PageHeader
        title="Courses"
        description="Course catalogue. Inactive courses stay on existing records but cannot be newly assigned."
        action={<CourseFormButton />}
      />
      <TableCard
        toolbar={<SearchBox placeholder="Search code, title or department" />}
        footer={<Pagination page={result.page} pageSize={result.pageSize} total={result.total} totalPages={result.totalPages} />}
      >
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="bg-slate-50">
            <tr>
              <th className={th}>Code</th>
              <th className={th}>Title</th>
              <th className={th}>Credit hrs</th>
              <th className={th}>Department</th>
              <th className={th}>Students</th>
              <th className={th}>Slots</th>
              <th className={th}>Status</th>
              <th className={`${th} text-right`}>Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {result.rows.length === 0 && <EmptyRow colSpan={8} searching={!!params.q} />}
            {result.rows.map((c) => (
              <tr key={c.id} className="hover:bg-slate-50">
                <td className={`${td} font-mono font-semibold`}>{c.course_code}</td>
                <td className={td}>{c.title}</td>
                <td className={td}>{c.credit_hours}</td>
                <td className={td}>{c.department}</td>
                <td className={td}>{c.assignment_count}</td>
                <td className={td}>{c.slot_count}</td>
                <td className={td}>
                  <StatusBadge status={c.status} />
                </td>
                <td className={`${td} text-right`}>
                  <div className="flex justify-end gap-1">
                    <ViewCourseButton course={c} />
                    <CourseFormButton course={c} />
                    <ToggleCourseStatusButton course={c} />
                    <DeleteCourseButton course={c} />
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
