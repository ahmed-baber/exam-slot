import { redirect } from "next/navigation";
import { requireStudent } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStudentState } from "@/features/student/state";
import { BranchPicker } from "@/features/student/branch-picker";

export const metadata = { title: "Select exam branch" };

export default async function SelectBranchPage() {
  const user = await requireStudent();
  const state = await getStudentState(user.id);
  // PDF 5.2: once saved, this page is never shown again (unless an approved change unlocks it once).
  if (state.branch && !state.branchUnlocked) redirect("/student");

  const { data: branches } = await createAdminClient()
    .from("branches")
    .select("id, code, name, city, address, contact_number")
    .eq("status", "active")
    .order("name");

  return (
    <div className="page-enter mx-auto flex max-w-5xl flex-col gap-4">
      <div>
        <p className="text-sm font-medium text-brand-700">{state.branch ? "Approved branch change" : "Step 1 of 2"}</p>
        <h1 className="text-2xl font-semibold text-slate-900">Where will you sit your exams?</h1>
        <p className="text-sm text-slate-600">
          {state.branch
            ? `Your current branch is ${state.branch.name}. Your request was approved, so you can choose a new branch once.`
            : "Choose the campus where you will take all your papers. You can make this choice only once."}
        </p>
      </div>
      {(branches ?? []).length === 0 ? (
        <p className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No branches are open for selection yet. Please check back later.
        </p>
      ) : (
        <BranchPicker branches={branches ?? []} isChange={!!state.branch} />
      )}
    </div>
  );
}
