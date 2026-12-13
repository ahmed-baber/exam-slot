"use client";

import { ConfirmDelete } from "@/components/admin/confirm-delete";
import { deleteBranch } from "./actions";

export function DeleteBranchButton({ id, code, studentCount }: { id: string; code: string; studentCount: number }) {
  return (
    <ConfirmDelete
      label={`branch ${code}`}
      description={
        studentCount > 0
          ? `${studentCount} student(s) have selected this branch, so it cannot be deleted. Edit it and set the status to Inactive instead.`
          : "This permanently removes the branch. This cannot be undone."
      }
      onConfirm={() => deleteBranch(id)}
    />
  );
}
