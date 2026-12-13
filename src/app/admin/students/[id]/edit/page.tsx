import { notFound } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { PageHeader } from "@/components/admin/list-parts";
import { getStudent } from "@/features/students/queries";
import { StudentForm } from "@/features/students/student-form";
import type { StudentInput } from "@/features/students/schema";

export const metadata = { title: "Edit student" };

export default async function EditStudentPage({ params }: PageProps<"/admin/students/[id]/edit">) {
  await requireAdmin();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const s = await getStudent(id);
  if (!s) notFound();

  const defaults: StudentInput = {
    full_name: s.full_name,
    email: s.email,
    phone: s.phone,
    cnic: s.cnic,
    date_of_birth: s.date_of_birth,
    gender: s.gender,
    address: s.address,
    guardian_name: s.guardian_name,
    guardian_cnic: s.guardian_cnic,
    guardian_occupation: s.guardian_occupation,
    guardian_contact: s.guardian_contact,
    emergency_contact: s.emergency_contact,
    registration_no: s.registration_no,
    program: s.program,
    semester: s.semester,
    session: s.session,
    previous_qualification: s.previous_qualification,
    previous_institute: s.previous_institute,
    previous_marks: s.previous_marks,
  };

  return (
    <div className="max-w-5xl">
      <PageHeader title={`Edit ${s.full_name}`} description={`Registration no. ${s.registration_no}`} />
      <StudentForm studentId={s.id} defaults={defaults} />
    </div>
  );
}
