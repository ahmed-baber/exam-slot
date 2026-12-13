import { redirect } from "next/navigation";
import { format } from "date-fns";
import { requireAdmin } from "@/lib/auth";
import { parseListParams } from "@/lib/list";
import { formatTime } from "@/lib/time";
import { activeCourseOptions, listSlots } from "@/features/slots/queries";
import { DeleteSlotButton, SlotFormButton } from "@/features/slots/slot-form";
import { EmptyRow, PageHeader, TableCard, td, th } from "@/components/admin/list-parts";
import { SearchBox } from "@/components/admin/search-box";
import { Pagination } from "@/components/admin/pagination";

export const metadata = { title: "Exam slots" };

export default async function SlotsPage({ searchParams }: PageProps<"/admin/slots">) {
  await requireAdmin();
  const params = parseListParams(await searchParams);
  const [result, courses] = await Promise.all([listSlots(params), activeCourseOptions()]);
  if (result.total > 0 && params.page > result.totalPages) {
    redirect(`/admin/slots?q=${encodeURIComponent(params.q)}&page=${result.totalPages}&pageSize=${params.pageSize}`);
  }

  return (
    <div>
      <PageHeader
        title="Exam slots"
        description="Students choose one of these slots for each assigned course. Offer more than one slot per course."
        action={<SlotFormButton courses={courses} />}
      />
      <TableCard
        toolbar={<SearchBox placeholder="Search course or date (YYYY-MM-DD)" />}
        footer={<Pagination page={result.page} pageSize={result.pageSize} total={result.total} totalPages={result.totalPages} />}
      >
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="bg-slate-50">
            <tr>
              <th className={th}>Course</th>
              <th className={th}>Date</th>
              <th className={th}>Day</th>
              <th className={th}>Time</th>
              <th className={th}>Chosen by</th>
              <th className={`${th} text-right`}>Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {result.rows.length === 0 && <EmptyRow colSpan={6} searching={!!params.q} />}
            {result.rows.map((s) => {
              const d = new Date(`${s.exam_date}T00:00:00`);
              return (
                <tr key={s.id} className="hover:bg-slate-50">
                  <td className={td}>
                    <span className="font-mono font-semibold">{s.course_code}</span>{" "}
                    <span className="text-slate-500">{s.course_title}</span>
                  </td>
                  <td className={td}>{format(d, "dd MMM yyyy")}</td>
                  <td className={td}>{format(d, "EEEE")}</td>
                  <td className={td}>
                    {formatTime(s.start_time)} – {formatTime(s.end_time)}
                  </td>
                  <td className={td}>
                    {s.selected_count > 0 ? (
                      <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-medium text-blue-800">{s.selected_count} student(s)</span>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className={`${td} text-right`}>
                    <div className="flex justify-end gap-1">
                      <SlotFormButton slot={s} courses={courses} />
                      <DeleteSlotButton slot={s} />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </TableCard>
    </div>
  );
}
