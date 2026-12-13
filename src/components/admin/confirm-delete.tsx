"use client";

import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui";
import type { ActionResult } from "@/lib/action-result";
import { Modal } from "./modal";

/** Delete button with a confirmation dialog (PDF §8 usability: confirmation before deleting). */
export function ConfirmDelete({
  label,
  description,
  onConfirm,
}: {
  label: string;
  description: string;
  onConfirm: () => Promise<ActionResult>;
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const confirm = () =>
    startTransition(async () => {
      const res = await onConfirm();
      if (res.ok) {
        toast.success(res.message);
        setOpen(false);
      } else {
        toast.error(res.error);
      }
    });

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded p-1.5 text-red-600 hover:bg-red-50"
        aria-label={`Delete ${label}`}
        title="Delete"
      >
        <Trash2 className="h-4 w-4" />
      </button>
      <Modal open={open} onClose={() => !pending && setOpen(false)} title={`Delete ${label}?`}>
        <p className="text-sm text-slate-600">{description}</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setOpen(false)} disabled={pending}>
            Cancel
          </Button>
          <Button variant="danger" onClick={confirm} pending={pending}>
            {pending ? "Deleting…" : "Delete"}
          </Button>
        </div>
      </Modal>
    </>
  );
}
