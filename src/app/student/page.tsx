import Link from "next/link";
import { redirect } from "next/navigation";
import { format } from "date-fns";
import { ArrowRight, Building2, CalendarCheck, Unlock } from "lucide-react";
import { requireStudent } from "@/lib/auth";
import { getStudentState } from "@/features/student/state";
import { Alert, cn } from "@/components/ui";

export const metadata = { title: "Student dashboard" };

function Group({ title, items }: { title: string; items: [string, React.ReactNode][] }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</h2>
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
        {items.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-slate-500">{label}</dt>
            <dd className="break-words text-sm font-medium text-slate-900">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default async function StudentHome() {
  const user = await requireStudent();
  const s = await getStudentState(user.id);
  if (!s.branch) redirect("/student/select-branch"); // PDF 5.2: first login goes to branch selection

  const p = s.profile;
  const sheetState = !s.assignmentComplete
    ? { label: "Assignment incomplete", tone: "bg-amber-100 text-amber-800" }
    : !s.sheet
      ? { label: "Not designed yet", tone: "bg-slate-200 text-slate-700" }
      : s.sheet.edit_unlocked
        ? { label: "Unlocked for one edit", tone: "bg-blue-100 text-blue-800" }
        : { label: "Saved & locked", tone: "bg-green-100 text-green-800" };

  return (
    <div className="page-enter mx-auto flex max-w-5xl flex-col gap-5">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Welcome, {p.full_name}</h1>
        <p className="text-sm text-slate-600">
          <span className="font-mono">{p.registration_no}</span> · {p.program} · Semester {p.semester}
        </p>
      </div>

      {s.branchUnlocked && (
        <Alert kind="info">
          <span className="inline-flex items-center gap-1 font-medium">
            <Unlock className="h-4 w-4" aria-hidden /> Branch change approved.
          </span>{" "}
          <Link href="/student/select-branch" className="font-medium underline">
            Choose your new branch
          </Link>{" "}
          (one time).
        </Alert>
      )}
      {s.sheet?.edit_unlocked && (
        <Alert kind="info">
          <span className="inline-flex items-center gap-1 font-medium">
            <Unlock className="h-4 w-4" aria-hidden /> Date sheet change approved.
          </span>{" "}
          <Link href="/student/date-sheet" className="font-medium underline">
            Edit your date sheet
          </Link>{" "}
          (one time).
        </Alert>
      )}
      {!s.assignmentComplete && (
        <Alert>
          Assignment incomplete: you have {s.courses.length} assigned course(s). You need 4 to 6 courses before designing a date sheet. Please
          contact the administration.
        </Alert>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <section className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            <Building2 className="h-4 w-4" aria-hidden /> Exam branch
          </h2>
          <p className="text-lg font-semibold text-slate-900">{s.branch.name}</p>
          <p className="text-sm text-slate-600">
            {s.branch.address}, {s.branch.city} · <span className="font-mono">{s.branch.code}</span>
          </p>
        </section>
        <section className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            <CalendarCheck className="h-4 w-4" aria-hidden /> Date sheet
          </h2>
          <span className={cn("w-fit rounded-full px-2.5 py-0.5 text-xs font-medium", sheetState.tone)}>{sheetState.label}</span>
          {s.sheet && <p className="text-sm text-slate-600">Saved {format(new Date(s.sheet.saved_at), "dd MMM yyyy, h:mm a")}</p>}
          {s.assignmentComplete && (
            <Link
              href={s.sheet && !s.sheet.edit_unlocked ? "/student/date-sheet/view" : "/student/date-sheet"}
              className="mt-1 inline-flex w-fit items-center gap-1.5 rounded-md bg-brand-800 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-700 active:scale-[0.98]"
            >
              {s.sheet && !s.sheet.edit_unlocked ? "View & print date sheet" : "Design date sheet"} <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          )}
        </section>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Assigned courses ({s.courses.length})</h2>
        {s.courses.length === 0 ? (
          <p className="text-sm text-slate-500">No courses assigned yet.</p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {s.courses.map((c) => (
              <li key={c.id} className="rounded-lg border border-slate-200 px-3 py-2 text-sm">
                <span className="font-mono font-semibold">{c.course_code}</span> · {c.title}
                <span className="ml-1 text-slate-500">({c.credit_hours} cr)</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Group
        title="Personal information"
        items={[
          ["Full name", p.full_name],
          ["Email", p.email],
          ["Phone", p.phone],
          ["CNIC / B-Form", p.cnic],
          ["Date of birth", format(new Date(`${p.date_of_birth}T00:00:00`), "dd MMM yyyy")],
          ["Gender", <span key="g" className="capitalize">{p.gender}</span>],
          ["Address", p.address],
        ]}
      />
      <Group
        title="Parent / guardian"
        items={[
          ["Father / guardian name", p.guardian_name],
          ["Parent CNIC", p.guardian_cnic],
          ["Occupation", p.guardian_occupation],
          ["Contact number", p.guardian_contact],
          ["Emergency contact", p.emergency_contact],
        ]}
      />
      <Group
        title="Academic"
        items={[
          ["Registration number", p.registration_no],
          ["Program / degree", p.program],
          ["Semester", p.semester],
          ["Session / batch", p.session],
          ["Previous qualification", p.previous_qualification],
          ["Previous institute", p.previous_institute],
          ["Marks / CGPA", p.previous_marks],
        ]}
      />
    </div>
  );
}
