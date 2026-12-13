"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Button, Field, SelectField } from "@/components/ui";
import { studentSchema, type StudentInput } from "./schema";
import { createStudent, updateStudent } from "./actions";
import { showSetupLinkToast } from "./setup-link-toast";

const EMPTY: StudentInput = {
  full_name: "",
  email: "",
  phone: "",
  cnic: "",
  date_of_birth: "",
  gender: "" as StudentInput["gender"],
  address: "",
  guardian_name: "",
  guardian_cnic: "",
  guardian_occupation: "",
  guardian_contact: "",
  emergency_contact: "",
  registration_no: "",
  program: "",
  semester: "" as unknown as number,
  session: "",
  previous_qualification: "",
  previous_institute: "",
  previous_marks: "",
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <legend className="px-1 text-sm font-semibold text-slate-900">{title}</legend>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
    </fieldset>
  );
}

/** Create / edit form with all PDF 4.3 fields in three groups. */
export function StudentForm({ studentId, defaults }: { studentId?: string; defaults?: StudentInput }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<StudentInput>({ resolver: zodResolver(studentSchema), defaultValues: defaults ?? EMPTY });

  const onSubmit = (values: StudentInput) =>
    startTransition(async () => {
      const res = studentId ? await updateStudent(studentId, values) : await createStudent(values);
      if (!res.ok) {
        toast.error(res.error);
        for (const [field, message] of Object.entries(res.fieldErrors ?? {})) setError(field as keyof StudentInput, { message });
        return;
      }
      toast.success(res.message);
      if (res.link) showSetupLinkToast(res.warning ?? "", res.link);
      router.push(`/admin/students/${res.id}`);
    });

  const f = (name: keyof StudentInput) => ({ ...register(name), required: true, error: errors[name]?.message });

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5" noValidate>
      <Section title="Personal information">
        <Field label="Full name" autoComplete="off" {...f("full_name")} />
        <Field label="Email (unique, used to log in)" type="email" autoComplete="off" {...f("email")} />
        <Field label="Phone" type="tel" placeholder="0300-1234567" {...f("phone")} />
        <Field label="CNIC / B-Form number" placeholder="35202-1234567-1" {...f("cnic")} />
        <Field label="Date of birth" type="date" {...f("date_of_birth")} />
        <SelectField
          label="Gender"
          placeholder="Select…"
          options={[
            { value: "male", label: "Male" },
            { value: "female", label: "Female" },
            { value: "other", label: "Other" },
          ]}
          {...f("gender")}
        />
        <Field label="Address" className="sm:col-span-2 lg:col-span-3" {...f("address")} />
      </Section>

      <Section title="Parent / guardian">
        <Field label="Father / guardian name" {...f("guardian_name")} />
        <Field label="Parent CNIC" placeholder="35202-1234567-1" {...f("guardian_cnic")} />
        <Field label="Occupation" {...f("guardian_occupation")} />
        <Field label="Contact number" type="tel" {...f("guardian_contact")} />
        <Field label="Emergency contact" type="tel" {...f("emergency_contact")} />
      </Section>

      <Section title="Academic">
        <Field label="Registration number (unique)" inputClassName="uppercase" placeholder="VU-2024-0006" {...f("registration_no")} />
        <Field label="Program / degree" placeholder="BS Computer Science" {...f("program")} />
        <Field label="Semester (1–12)" type="number" min={1} max={12} {...f("semester")} />
        <Field label="Session / batch" placeholder="2024-2028" {...f("session")} />
        <Field label="Previous qualification" placeholder="FSc Pre-Engineering" {...f("previous_qualification")} />
        <Field label="Previous institute" {...f("previous_institute")} />
        <Field label="Marks or CGPA" placeholder="880/1100 or 3.45" {...f("previous_marks")} />
      </Section>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Link
          href={studentId ? `/admin/students/${studentId}` : "/admin/students"}
          className="inline-flex items-center justify-center rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
        >
          Cancel
        </Link>
        <Button type="submit" pending={pending}>
          {pending ? "Saving…" : studentId ? "Save changes" : "Create student & send setup email"}
        </Button>
      </div>
    </form>
  );
}
