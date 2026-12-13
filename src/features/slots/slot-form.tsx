"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button, Field, SelectField } from "@/components/ui";
import { Modal } from "@/components/admin/modal";
import { ConfirmDelete } from "@/components/admin/confirm-delete";
import { slotSchema, type SlotInput, type SlotRow } from "./schema";
import { createSlot, deleteSlot, updateSlot } from "./actions";

type Option = { value: string; label: string };

export function SlotFormButton({ slot, courses }: { slot?: SlotRow; courses: Option[] }) {
  const [open, setOpen] = useState(false);
  const locked = !!slot && slot.selected_count > 0;
  return (
    <>
      {slot ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          disabled={locked}
          className="rounded p-1.5 text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
          aria-label={`Edit slot ${slot.course_code} ${slot.exam_date}`}
          title={locked ? "Chosen by students — protected" : "Edit"}
        >
          <Pencil className="h-4 w-4" />
        </button>
      ) : (
        <Button onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" aria-hidden /> Add slot
        </Button>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title={slot ? `Edit slot · ${slot.course_code}` : "Add exam slot"}>
        <SlotForm slot={slot} courses={courses} onDone={() => setOpen(false)} />
      </Modal>
    </>
  );
}

function SlotForm({ slot, courses, onDone }: { slot?: SlotRow; courses: Option[]; onDone: () => void }) {
  const [pending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<SlotInput>({
    resolver: zodResolver(slotSchema),
    defaultValues: slot
      ? { course_id: slot.course_id, exam_date: slot.exam_date, start_time: slot.start_time.slice(0, 5), end_time: slot.end_time.slice(0, 5) }
      : { course_id: "", exam_date: "", start_time: "09:00", end_time: "12:00" },
  });

  const onSubmit = (values: SlotInput) =>
    startTransition(async () => {
      const res = slot ? await updateSlot(slot.id, values) : await createSlot(values);
      if (res.ok) {
        toast.success(res.message);
        onDone();
        return;
      }
      toast.error(res.error);
      for (const [f, m] of Object.entries(res.fieldErrors ?? {})) setError(f as keyof SlotInput, { message: m });
    });

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2" noValidate>
      <SelectField label="Course" placeholder="Select a course…" options={courses} className="sm:col-span-2" required {...register("course_id")} error={errors.course_id?.message} />
      <Field label="Exam date" type="date" className="sm:col-span-2" required {...register("exam_date")} error={errors.exam_date?.message} />
      <Field label="Start time" type="time" required {...register("start_time")} error={errors.start_time?.message} />
      <Field label="End time" type="time" required {...register("end_time")} error={errors.end_time?.message} />
      <p className="text-xs text-slate-500 sm:col-span-2">Times are Pakistan time. Slots must be in the future and unique per course, date and start time.</p>
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button type="button" variant="secondary" onClick={onDone} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" pending={pending}>
          {pending ? "Saving…" : slot ? "Save changes" : "Create slot"}
        </Button>
      </div>
    </form>
  );
}

export function DeleteSlotButton({ slot }: { slot: SlotRow }) {
  return (
    <ConfirmDelete
      label={`slot ${slot.course_code} on ${slot.exam_date}`}
      description={
        slot.selected_count > 0
          ? `${slot.selected_count} student(s) have chosen this slot, so it is protected and cannot be deleted.`
          : "This permanently removes the exam slot."
      }
      onConfirm={() => deleteSlot(slot.id)}
    />
  );
}
