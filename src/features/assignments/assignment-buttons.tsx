"use client";

import { useTransition } from "react";
import { Minus, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui";
import { addAssignment, removeAssignment } from "./actions";

export function AssignmentButton({
  studentId,
  courseId,
  mode,
  disabled,
}: {
  studentId: string;
  courseId: string;
  mode: "add" | "remove";
  disabled?: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const run = () =>
    startTransition(async () => {
      const res = mode === "add" ? await addAssignment(studentId, courseId) : await removeAssignment(studentId, courseId);
      if (res.ok) toast.success(res.message);
      else toast.error(res.error);
    });
  return (
    <Button
      variant={mode === "add" ? "secondary" : "ghost"}
      className={mode === "remove" ? "px-2 py-1 text-xs text-red-600 hover:bg-red-50" : "px-2 py-1 text-xs"}
      onClick={run}
      pending={pending}
      disabled={disabled}
    >
      {mode === "add" ? <Plus className="h-3.5 w-3.5" aria-hidden /> : <Minus className="h-3.5 w-3.5" aria-hidden />}
      {mode === "add" ? "Assign" : "Remove"}
    </Button>
  );
}
