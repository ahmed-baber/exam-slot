import Link from "next/link";
import { redirect } from "next/navigation";
import { requireStudent } from "@/lib/auth";
import { getStudentState, slotsForCourses } from "@/features/student/state";
import { DateSheetDesigner } from "@/features/student/date-sheet-designer";
import { Alert } from "@/components/ui";

export const metadata = { title: "Design date sheet" };

export default async function DateSheetPage() {
  const user = await requireStudent();
  const state = await getStudentState(user.id);
  if (!state.branch) redirect("/student/select-branch");
  // Saved and not unlocked -> read-only view (PDF 5.4).
  if (state.sheet && !state.sheet.edit_unlocked) redirect("/student/date-sheet/view");

  if (!state.assignmentComplete) {
    return (
      <div className="page-enter mx-auto flex max-w-3xl flex-col gap-4">
        <h1 className="text-2xl font-semibold">Design your date sheet</h1>
        <Alert>
          Assignment incomplete: you have {state.courses.length} assigned course(s). At least 4 are needed before you can design a date
          sheet. Please contact the administration.
        </Alert>
        <Link href="/student" className="text-sm text-brand-700 hover:underline">
          Back to dashboard
        </Link>
      </div>
    );
  }

  const slots = await slotsForCourses(state.courses.map((c) => c.id));
  const initial = Object.fromEntries(state.selections.filter((s) => slots.some((x) => x.id === s.id)).map((s) => [s.course_id, s.id]));

  return (
    <div className="page-enter mx-auto flex max-w-5xl flex-col gap-4">
      <div>
        <p className="text-sm font-medium text-brand-700">{state.sheet ? "Approved date sheet change" : "Step 2 of 2"}</p>
        <h1 className="text-2xl font-semibold text-slate-900">Design your date sheet</h1>
        <p className="text-sm text-slate-600">
          Pick one exam slot for each course. Two papers cannot be on the same date at overlapping times. Exam branch:{" "}
          <strong>{state.branch.name}</strong>.
        </p>
      </div>
      {state.sheet && (
        <Alert kind="info">Your date sheet change was approved. You can save a new date sheet once; it will lock again after saving.</Alert>
      )}
      <DateSheetDesigner courses={state.courses} slots={slots} initial={initial} />
    </div>
  );
}
