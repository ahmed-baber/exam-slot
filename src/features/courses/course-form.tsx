"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button, Field, SelectField } from "@/components/ui";
import { Modal } from "@/components/admin/modal";
import type { ActionResult } from "@/lib/action-result";
import { courseSchema, type Course, type CourseInput } from "./schema";
import { createCourse, updateCourse } from "./actions";

const EMPTY: CourseInput = { course_code: "", title: "", credit_hours: 3, department: "", status: "active" };

/** "Add course" button or row "Edit" icon that opens the course form in a modal. */
export function CourseFormButton({ course }: { course?: Course }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {course ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded p-1.5 text-slate-600 hover:bg-slate-100"
          aria-label={`Edit ${course.course_code}`}
          title="Edit"
        >
          <Pencil className="h-4 w-4" />
        </button>
      ) : (
        <Button onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" aria-hidden /> Add course
        </Button>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title={course ? `Edit course ${course.course_code}` : "Add course"}>
        <CourseForm course={course} onDone={() => setOpen(false)} />
      </Modal>
    </>
  );
}

function CourseForm({ course, onDone }: { course?: Course; onDone: () => void }) {
  const [pending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<CourseInput>({
    resolver: zodResolver(courseSchema),
    defaultValues: course
      ? {
          course_code: course.course_code,
          title: course.title,
          credit_hours: course.credit_hours,
          department: course.department,
          status: course.status,
        }
      : EMPTY,
  });

  const onSubmit = (values: CourseInput) =>
    startTransition(async () => {
      const res: ActionResult = course ? await updateCourse(course.id, values) : await createCourse(values);
      if (res.ok) {
        toast.success(res.message);
        onDone();
        return;
      }
      toast.error(res.error);
      for (const [field, message] of Object.entries(res.fieldErrors ?? {})) setError(field as keyof CourseInput, { message });
    });

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2" noValidate>
      <Field label="Course code (unique)" required {...register("course_code")} error={errors.course_code?.message} inputClassName="uppercase" />
      <Field
        label="Credit hours (1–6)"
        type="number"
        min={1}
        max={6}
        step={1}
        required {...register("credit_hours")}
        error={errors.credit_hours?.message}
      />
      <Field label="Title" required {...register("title")} error={errors.title?.message} className="sm:col-span-2" />
      <Field label="Department" required {...register("department")} error={errors.department?.message} />
      <SelectField
        label="Status"
        {...register("status")}
        error={errors.status?.message}
        options={[
          { value: "active", label: "Active" },
          { value: "inactive", label: "Inactive" },
        ]}
      />
      <div className="flex items-end justify-end gap-2 sm:col-span-2">
        <Button type="button" variant="secondary" onClick={onDone} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" pending={pending}>
          {pending ? "Saving…" : course ? "Save changes" : "Create course"}
        </Button>
      </div>
    </form>
  );
}
