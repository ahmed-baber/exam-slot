"use client";

import { useState, useTransition } from "react";
import { Eye, Power } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { Modal } from "@/components/admin/modal";
import { ConfirmDelete } from "@/components/admin/confirm-delete";
import { StatusBadge } from "@/components/admin/list-parts";
import { cn } from "@/components/ui";
import type { Course } from "./schema";
import { deleteCourse, setCourseStatus } from "./actions";

/** Read-only details dialog ("view" in PDF 4.2 CRUD). */
export function ViewCourseButton({ course }: { course: Course }) {
  const [open, setOpen] = useState(false);
  const rows: [string, React.ReactNode][] = [
    ["Course code", <span key="c" className="font-mono font-semibold">{course.course_code}</span>],
    ["Title", course.title],
    ["Credit hours", course.credit_hours],
    ["Department", course.department],
    ["Status", <StatusBadge key="s" status={course.status} />],
    ["Students assigned", course.assignment_count ?? 0],
    ["Exam slots", course.slot_count ?? 0],
    ["Created", format(new Date(course.created_at), "dd MMM yyyy, h:mm a")],
  ];
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded p-1.5 text-slate-600 hover:bg-slate-100"
        aria-label={`View ${course.course_code}`}
        title="View"
      >
        <Eye className="h-4 w-4" />
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={`Course ${course.course_code}`}>
        <dl className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-[auto_1fr]">
          {rows.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-sm font-medium text-slate-500">{label}</dt>
              <dd className="text-sm text-slate-900">{value}</dd>
            </div>
          ))}
        </dl>
      </Modal>
    </>
  );
}

export function ToggleCourseStatusButton({ course }: { course: Course }) {
  const [pending, startTransition] = useTransition();
  const next = course.status === "active" ? "inactive" : "active";
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const res = await setCourseStatus(course.id, next);
          if (res.ok) toast.success(res.message);
          else toast.error(res.error);
        })
      }
      className={cn(
        "rounded p-1.5 hover:bg-slate-100 disabled:opacity-50",
        course.status === "active" ? "text-amber-600" : "text-green-600",
      )}
      aria-label={`${next === "inactive" ? "Deactivate" : "Activate"} ${course.course_code}`}
      title={next === "inactive" ? "Deactivate" : "Activate"}
    >
      <Power className={cn("h-4 w-4", pending && "animate-pulse")} />
    </button>
  );
}

export function DeleteCourseButton({ course }: { course: Course }) {
  const inUse = (course.assignment_count ?? 0) + (course.slot_count ?? 0) > 0;
  return (
    <ConfirmDelete
      label={`course ${course.course_code}`}
      description={
        inUse
          ? `This course has ${course.assignment_count} assignment(s) and ${course.slot_count} exam slot(s), so it cannot be deleted. Deactivate it instead.`
          : "This permanently removes the course. This cannot be undone."
      }
      onConfirm={() => deleteCourse(course.id)}
    />
  );
}
