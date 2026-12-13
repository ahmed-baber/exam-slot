import { requireAdmin } from "@/lib/auth";
import { PageHeader } from "@/components/admin/list-parts";
import { StudentForm } from "@/features/students/student-form";

export const metadata = { title: "Add student" };

export default async function NewStudentPage() {
  await requireAdmin();
  return (
    <div className="max-w-5xl">
      <PageHeader
        title="Add student"
        description="All fields are required. A password setup email is sent to the student's email as soon as the record is saved."
      />
      <StudentForm />
    </div>
  );
}
