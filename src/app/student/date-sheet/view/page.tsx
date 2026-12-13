import Link from "next/link";
import { redirect } from "next/navigation";
import { format } from "date-fns";
import { CheckCircle2, GraduationCap, Lock } from "lucide-react";
import { requireStudent } from "@/lib/auth";
import { formatTime } from "@/lib/time";
import { getStudentState } from "@/features/student/state";
import { PrintButton } from "@/features/student/client-bits";

export const metadata = { title: "My date sheet" };

export default async function DateSheetViewPage({ searchParams }: PageProps<"/student/date-sheet/view">) {
  const user = await requireStudent();
  const state = await getStudentState(user.id);
  if (!state.sheet) redirect(state.branch ? "/student/date-sheet" : "/student/select-branch");
  const { saved } = await searchParams;

  // PDF 5.4: course code, title, date, day and time, sorted by date (then time).
  const titleOf = new Map(state.courses.map((c) => [c.id, c]));
  const rows = [...state.selections].sort((a, b) => (a.exam_date + a.start_time).localeCompare(b.exam_date + b.start_time));

  return (
    <div className="page-enter mx-auto flex max-w-4xl flex-col gap-4">
      {saved && (
        <div role="status" className="no-print success-pop flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          <CheckCircle2 className="h-5 w-5" aria-hidden /> Your date sheet has been saved and locked.
        </div>
      )}
      <div className="no-print flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-1.5 text-sm text-slate-600">
          <Lock className="h-4 w-4" aria-hidden />
          {state.sheet.edit_unlocked ? "Editing unlocked by admin approval." : "Locked. Use Need Help to request a change."}
        </p>
        <div className="flex gap-2">
          {state.sheet.edit_unlocked && (
            <Link href="/student/date-sheet" className="inline-flex items-center rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium hover:bg-slate-50">
              Edit date sheet
            </Link>
          )}
          <PrintButton />
        </div>
      </div>

      <article className="print-area rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <header className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-brand-800">
              <GraduationCap className="h-5 w-5" aria-hidden /> Virtual University · ExamSlot
            </p>
            <h1 className="mt-1 text-xl font-semibold text-slate-900">Examination Date Sheet</h1>
          </div>
          <p className="text-right text-xs text-slate-500">Saved {format(new Date(state.sheet.saved_at), "dd MMM yyyy, h:mm a")}</p>
        </header>
        <dl className="grid gap-3 py-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-slate-500">Student name</dt>
            <dd className="font-medium">{state.profile.full_name}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Registration number</dt>
            <dd className="font-mono font-medium">{state.profile.registration_no}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Program</dt>
            <dd className="font-medium">{state.profile.program}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Exam branch</dt>
            <dd className="font-medium">
              {state.branch ? `${state.branch.name} (${state.branch.code}), ${state.branch.city}` : "—"}
            </dd>
          </div>
        </dl>
        <div className="overflow-x-auto">
          <table className="min-w-full border-collapse text-sm">
            <thead>
              <tr className="border-y border-slate-300 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-600">
                <th className="px-3 py-2">Course code</th>
                <th className="px-3 py-2">Course title</th>
                <th className="px-3 py-2">Date</th>
                <th className="px-3 py-2">Day</th>
                <th className="px-3 py-2">Time</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => {
                const d = new Date(`${s.exam_date}T00:00:00`);
                const c = titleOf.get(s.course_id);
                return (
                  <tr key={s.id} className="border-b border-slate-200">
                    <td className="whitespace-nowrap px-3 py-2 font-mono font-semibold">{c?.course_code}</td>
                    <td className="px-3 py-2">{c?.title}</td>
                    <td className="whitespace-nowrap px-3 py-2">{format(d, "dd MMM yyyy")}</td>
                    <td className="whitespace-nowrap px-3 py-2">{format(d, "EEEE")}</td>
                    <td className="whitespace-nowrap px-3 py-2">
                      {formatTime(s.start_time)} – {formatTime(s.end_time)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-4 text-xs text-slate-500">Bring this date sheet and your CNIC to the examination centre.</p>
      </article>
    </div>
  );
}
