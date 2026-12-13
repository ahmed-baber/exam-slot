import Link from "next/link";
import { notFound } from "next/navigation";
import { format } from "date-fns";
import { ArrowLeft, Pencil } from "lucide-react";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { getStudent } from "@/features/students/queries";
import { DeleteStudentButton, PhotoManager, ResendSetupButton } from "@/features/students/student-actions";
import { StatusBadge } from "@/components/admin/list-parts";

export const metadata = { title: "Student details" };

function Group({ title, items }: { title: string; items: [string, React.ReactNode][] }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">{title}</h2>
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
        {items.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-slate-500">{label}</dt>
            <dd className="text-sm font-medium text-slate-900 break-words">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default async function StudentDetailsPage({ params }: PageProps<"/admin/students/[id]">) {
  await requireAdmin();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const s = await getStudent(id);
  if (!s) notFound();

  const n = s.courses.length;
  return (
    <div className="flex max-w-5xl flex-col gap-5">
      <Link href="/admin/students" className="inline-flex w-fit items-center gap-1 text-sm text-brand-700 hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden /> All students
      </Link>

      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center">
        <PhotoManager id={s.id} url={s.photoSignedUrl} name={s.full_name} />
        <div className="flex-1">
          <h1 className="text-2xl font-semibold text-slate-900">{s.full_name}</h1>
          <p className="font-mono text-sm text-slate-600">{s.registration_no}</p>
          <p className="text-sm text-slate-600">{s.email}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <StatusBadge status={s.accountActive ? "active" : "pending"} />
            <span className="text-xs text-slate-500 self-center">
              {s.accountActive ? "Password set" : "Waiting for the student to set a password"}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/admin/students/${s.id}/edit`}
            className="inline-flex items-center gap-2 rounded-md bg-brand-800 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
          >
            <Pencil className="h-4 w-4" aria-hidden /> Edit
          </Link>
          <ResendSetupButton id={s.id} />
          <div className="flex items-center rounded-md border border-red-200 px-1">
            <DeleteStudentButton id={s.id} name={s.full_name} redirectTo="/admin/students" />
          </div>
        </div>
      </div>

      <Group
        title="Personal information"
        items={[
          ["Full name", s.full_name],
          ["Email", s.email],
          ["Phone", s.phone],
          ["CNIC / B-Form", s.cnic],
          ["Date of birth", format(new Date(`${s.date_of_birth}T00:00:00`), "dd MMM yyyy")],
          ["Gender", <span key="g" className="capitalize">{s.gender}</span>],
          ["Address", s.address],
        ]}
      />
      <Group
        title="Parent / guardian"
        items={[
          ["Father / guardian name", s.guardian_name],
          ["Parent CNIC", s.guardian_cnic],
          ["Occupation", s.guardian_occupation],
          ["Contact number", s.guardian_contact],
          ["Emergency contact", s.emergency_contact],
        ]}
      />
      <Group
        title="Academic"
        items={[
          ["Registration number", s.registration_no],
          ["Program / degree", s.program],
          ["Semester", s.semester],
          ["Session / batch", s.session],
          ["Previous qualification", s.previous_qualification],
          ["Previous institute", s.previous_institute],
          ["Marks / CGPA", s.previous_marks],
          ["Exam branch", s.branch ? `${s.branch.name} (${s.branch.code})` : "Not selected yet"],
        ]}
      />
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
          Assigned courses ({n})
        </h2>
        {n === 0 ? (
          <p className="text-sm text-slate-500">No courses assigned yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {s.courses.map((c) => (
              <li key={c.course_code} className="flex justify-between py-2 text-sm">
                <span>
                  <span className="font-mono font-semibold">{c.course_code}</span> · {c.title}
                </span>
                <span className="text-slate-500">{c.credit_hours} cr</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
